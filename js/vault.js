import {
  ITERATIONS, randomBytes, toB64, fromB64, deriveKek, randomKek, newMasterKey, wrapKey, unwrapKey,
  exportKey, importKey, seal, open, boxSize, noiseBox, recoveryCode, normalizeRecoveryCode, similar
} from './crypto.js';
import { emptyVault, decoyVault } from './defaults.js';

const local = chrome.storage.local;
const sync = chrome.storage.sync;

const MAX_TRIES = 5;
const WAIT_MS = 5 * 60_000;
const SYNC_CHUNK = 7000;
const SYNC_LIMIT = 90_000;
const PUSH_GAP = 2000;
const TOMBSTONE_MS = 90 * 24 * 60 * 60_000;

export const BACKUP_FORMAT = 'tuckmark-backup';

export async function getRecord() {
  return (await local.get('record')).record || null;
}

async function putRecord(record, { keys = false } = {}) {
  record.updatedAt = Date.now();
  record.rev = (record.rev || 0) + 1;
  if (keys) record.keysRev = (record.keysRev || 0) + 1;
  await local.set({ record });
  if (keys) await flushSync();
  else schedulePush();
}

export async function getSettings() {
  const { settings } = await local.get('settings');
  return { theme: 'system', autoLock: 5, sync: true, previews: true, tabStrip: true, ...settings };
}

export async function setSettings(patch) {
  const settings = { ...(await getSettings()), ...patch };
  await local.set({ settings });
  if ('sync' in patch) {
    const record = await getRecord();
    if (patch.sync && record) await pushSync(record);
    if (!patch.sync) await clearSync();
  }
  return settings;
}

async function fillerSlot(size) {
  const kek = await randomKek();
  return { salt: toB64(randomBytes(16)), wrap: await wrapKey(await newMasterKey(), kek), box: noiseBox(size) };
}

async function passSlot(mk, passphrase, box) {
  const salt = randomBytes(16);
  return { salt: toB64(salt), wrap: await wrapKey(mk, await deriveKek(passphrase, salt)), box };
}

async function tryUnwrap(slot, secret, iterations) {
  try {
    return await unwrapKey(slot.wrap, await deriveKek(secret, fromB64(slot.salt), iterations));
  } catch {
    return null;
  }
}

export async function create(passphrase, { sync } = {}) {
  if (sync !== undefined) {
    const { settings } = await local.get('settings');
    await local.set({ settings: { ...settings, sync } });
  }
  const mk = await newMasterKey();
  const data = emptyVault('real');
  const box = await seal(mk, data);
  const index = randomBytes(1)[0] % 2;
  const slots = [];
  slots[index] = await passSlot(mk, passphrase, box);
  slots[1 - index] = await fillerSlot(boxSize(box));

  const code = recoveryCode();
  const recSalt = randomBytes(16);
  const recovery = { salt: toB64(recSalt), wrap: await wrapKey(mk, await deriveKek(code, recSalt)) };

  await putRecord({ v: 1, vid: toB64(randomBytes(12)), iterations: ITERATIONS, slots, recovery }, { keys: true });
  await resetTries();
  return { code, ctx: { mk, slot: index }, data };
}

async function findSlot(record, passphrase) {
  const keys = await Promise.all(record.slots.map((s) => tryUnwrap(s, passphrase, record.iterations)));
  const slot = keys.findIndex(Boolean);
  return slot < 0 ? null : { mk: keys[slot], slot };
}

export async function unlock(passphrase) {
  const record = await getRecord();
  let found = await findSlot(record, passphrase);
  if (!found) {
    const remote = await newerRemoteKeys(record);
    found = remote && (await findSlot(remote, passphrase));
    if (!found) return null;
    adoptKeys(record, remote, found.slot);
    await local.set({ record });
  }
  return { ctx: found, data: await open(found.mk, record.slots[found.slot].box) };
}

export async function unlockWithRecovery(code) {
  const record = await getRecord();
  const secret = normalizeRecoveryCode(code);
  let mk = await tryUnwrap(record.recovery, secret, record.iterations);
  if (!mk) {
    const remote = await newerRemoteKeys(record);
    mk = remote && (await tryUnwrap(remote.recovery, secret, remote.iterations));
    if (!mk) return null;
    record.recovery = remote.recovery;
    await local.set({ record });
  }
  for (const [slot, s] of record.slots.entries()) {
    try {
      const data = await open(mk, s.box);
      return { ctx: { mk, slot }, data };
    } catch {}
  }
  return null;
}

export async function load(ctx) {
  const record = await getRecord();
  return open(ctx.mk, record.slots[ctx.slot].box);
}

export async function save(ctx, data) {
  await reconcile(ctx, data);
  const record = await getRecord();
  const other = 1 - ctx.slot;
  // The real vault sets the size of both slots, so it can shrink again after
  // deletions. A decoy session can't re-encrypt the real slot, so it keeps up.
  let box = await seal(ctx.mk, data, data.kind === 'real' ? 0 : boxSize(record.slots[other].box));

  if (data.kind === 'real') {
    if (data.decoy) {
      const decoyKey = await importKey(data.decoy);
      const decoyData = await open(decoyKey, record.slots[other].box);
      const decoyBox = await seal(decoyKey, decoyData, boxSize(box));
      if (boxSize(decoyBox) > boxSize(box)) box = await seal(ctx.mk, data, boxSize(decoyBox));
      record.slots[other].box = decoyBox;
    } else {
      record.slots[other].box = noiseBox(boxSize(box));
    }
  }

  record.slots[ctx.slot].box = box;
  await putRecord(record);
}

export async function verify(ctx, passphrase) {
  const record = await getRecord();
  return Boolean(await tryUnwrap(record.slots[ctx.slot], passphrase, record.iterations));
}

export async function changePassphrase(ctx, current, next, data) {
  if (data) await reconcile(ctx, data);
  if (!(await verify(ctx, current))) return 'wrong';
  const record = await getRecord();
  const other = record.slots[1 - ctx.slot];
  if (await tryUnwrap(other, next, record.iterations)) return 'taken';
  record.slots[ctx.slot] = await passSlot(ctx.mk, next, record.slots[ctx.slot].box);
  record.iterations = ITERATIONS;
  await putRecord(record, { keys: true });
  return 'ok';
}

export async function resetPassphrase(ctx, next) {
  const record = await getRecord();
  record.slots[ctx.slot] = await passSlot(ctx.mk, next, record.slots[ctx.slot].box);
  await putRecord(record, { keys: true });
  await resetTries();
}

export async function newRecoveryCode(ctx, data) {
  const code = recoveryCode();
  if (data.kind !== 'real') return code;
  await reconcile(ctx, data);
  const record = await getRecord();
  const salt = randomBytes(16);
  record.recovery = { salt: toB64(salt), wrap: await wrapKey(ctx.mk, await deriveKek(code, salt)) };
  await putRecord(record, { keys: true });
  return code;
}

export async function enableDecoy(ctx, data, current, decoyPassphrase) {
  if (data.kind !== 'real') return 'unavailable';
  await reconcile(ctx, data);
  if (!(await verify(ctx, current))) return 'wrong';
  if (similar(current, decoyPassphrase)) return 'similar';

  const record = await getRecord();
  const other = 1 - ctx.slot;
  const decoyKey = await newMasterKey();
  const decoyBox = await seal(decoyKey, decoyVault(), boxSize(record.slots[ctx.slot].box));
  record.slots[other] = await passSlot(decoyKey, decoyPassphrase, decoyBox);
  record.keysRev = (record.keysRev || 0) + 1;
  await local.set({ record });

  data.decoy = await exportKey(decoyKey);
  await save(ctx, data);
  return 'ok';
}

export async function disableDecoy(ctx, data) {
  await reconcile(ctx, data);
  const record = await getRecord();
  const other = 1 - ctx.slot;
  record.slots[other] = await fillerSlot(boxSize(record.slots[ctx.slot].box));
  record.keysRev = (record.keysRev || 0) + 1;
  await local.set({ record });
  delete data.decoy;
  await save(ctx, data);
}

export async function loadDecoy(realCtx, data) {
  const record = await getRecord();
  const slot = 1 - realCtx.slot;
  const mk = await importKey(data.decoy);
  return { ctx: { mk, slot }, data: await open(mk, record.slots[slot].box) };
}

export async function exportBackup() {
  const record = await getRecord();
  return JSON.stringify({ format: BACKUP_FORMAT, ...record });
}

export async function readBackup(text, passphrase) {
  let backup;
  try {
    backup = JSON.parse(text);
  } catch {
    return { error: 'file' };
  }
  if (backup.format !== BACKUP_FORMAT || !Array.isArray(backup.slots)) return { error: 'file' };
  for (const s of backup.slots) {
    const mk = await tryUnwrap(s, passphrase, backup.iterations);
    if (mk) return { data: await open(mk, s.box) };
  }
  return { error: 'passphrase' };
}

export const isWebUrl = (url) => /^https?:\/\//i.test(String(url));

export function merge(target, incoming) {
  const byName = new Map(target.folders.map((f) => [f.name.toLowerCase(), f.id]));
  const folderMap = new Map();
  for (const f of incoming.folders) {
    let id = byName.get(f.name.toLowerCase());
    if (!id) {
      id = f.id;
      target.folders.push({ ...f });
      byName.set(f.name.toLowerCase(), id);
    }
    folderMap.set(f.id, id);
  }
  const urls = new Set(target.bookmarks.map((b) => b.url));
  for (const b of incoming.bookmarks) {
    if (isWebUrl(b.url) && !urls.has(b.url)) target.bookmarks.push({ ...b, folderId: folderMap.get(b.folderId) || b.folderId });
  }
  const noteIds = new Set(target.notes.map((n) => n.id));
  for (const n of incoming.notes) {
    if (!noteIds.has(n.id)) target.notes.push({ ...n, folderId: folderMap.get(n.folderId) || n.folderId });
  }
  return target;
}

export async function wipe() {
  await local.clear();
  await clearSync();
  await chrome.storage.session.clear();
}

export async function getTries() {
  const { tries } = await local.get('tries');
  return { count: 0, until: 0, ...tries };
}

export async function failTry() {
  const tries = await getTries();
  tries.count += 1;
  if (tries.count % MAX_TRIES === 0) tries.until = Date.now() + WAIT_MS * 2 ** (tries.count / MAX_TRIES - 1);
  await local.set({ tries });
  return { ...tries, left: MAX_TRIES - (tries.count % MAX_TRIES) };
}

export function resetTries() {
  return local.set({ tries: { count: 0, until: 0 } });
}

const stamp = (item) => item.updatedAt || item.createdAt || 0;

export function remove(data, kind, id) {
  data[kind] = data[kind].filter((item) => item.id !== id);
  data.deleted = { ...data.deleted, [id]: Date.now() };
}

function mergeChanges(target, incoming) {
  const deleted = { ...target.deleted };
  for (const [id, at] of Object.entries(incoming.deleted || {})) deleted[id] = Math.max(at, deleted[id] || 0);
  for (const kind of ['folders', 'bookmarks', 'notes']) {
    const mine = new Map(target[kind].map((item) => [item.id, item]));
    for (const item of incoming[kind] || []) {
      const own = mine.get(item.id);
      if (!own) target[kind].push(item);
      else if (stamp(item) > stamp(own)) Object.assign(own, item);
      else if (kind === 'bookmarks') {
        own.visits = Math.max(own.visits || 0, item.visits || 0);
        own.lastVisited = Math.max(own.lastVisited || 0, item.lastVisited || 0) || undefined;
      }
    }
    target[kind] = target[kind].filter((item) => !(item.id in deleted) || stamp(item) > deleted[item.id]);
  }
  const cutoff = Date.now() - TOMBSTONE_MS;
  target.deleted = Object.fromEntries(Object.entries(deleted).filter(([, at]) => at > cutoff));
}

function adoptKeys(record, remote, slot) {
  record.iterations = remote.iterations;
  record.recovery = remote.recovery;
  record.keysRev = remote.keysRev;
  record.slots[slot] = { ...remote.slots[slot], box: record.slots[slot].box };
}

const sameVault = (a, b) => !a.vid || !b.vid || a.vid === b.vid;

async function readRemote() {
  const all = await sync.get(null);
  const meta = all.vault_meta;
  if (!meta) return null;
  let payload = '';
  for (let i = 0; i < meta.parts; i++) {
    if (typeof all[`vault_${i}`] !== 'string') return null;
    payload += all[`vault_${i}`];
  }
  try {
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

async function syncedRev() {
  return (await local.get('syncedRev')).syncedRev || 0;
}

async function newerRemoteKeys(record) {
  if (!(await getSettings()).sync) return null;
  const remote = await readRemote();
  return remote && sameVault(remote, record) && (remote.keysRev || 0) > (record.keysRev || 0) ? remote : null;
}

async function reconcile(ctx, data) {
  if (!(await getSettings()).sync) return;
  const [remote, record, seen] = await Promise.all([readRemote(), getRecord(), syncedRev()]);
  if (!remote || !record || (remote.rev || 0) <= seen || !sameVault(remote, record)) return;

  let theirs = null;
  try {
    theirs = await open(ctx.mk, remote.slots[ctx.slot].box);
  } catch {}
  const keysCurrent = (remote.keysRev || 0) >= (record.keysRev || 0);
  if ((remote.keysRev || 0) > (record.keysRev || 0)) adoptKeys(record, remote, ctx.slot);
  record.slots[1 - ctx.slot] = remote.slots[1 - ctx.slot];
  if (theirs) {
    if (data.kind === 'real' && keysCurrent) {
      if (theirs.decoy) data.decoy = theirs.decoy;
      else delete data.decoy;
    }
    mergeChanges(data, theirs);
  }
  record.rev = Math.max(record.rev || 0, remote.rev);
  await local.set({ record, syncedRev: remote.rev });
}

let pushTimer = null;
let lastPush = 0;

function schedulePush() {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(flushSync, Math.max(0, lastPush + PUSH_GAP - Date.now()));
}

export async function flushSync() {
  clearTimeout(pushTimer);
  pushTimer = null;
  const record = await getRecord();
  if (!record || (record.rev || 0) <= (await syncedRev())) return 'idle';
  lastPush = Date.now();
  return pushSync(record);
}

async function pushSync(record) {
  const settings = await getSettings();
  if (!settings.sync) return 'off';
  const { vault_meta: meta } = await sync.get('vault_meta');
  if (meta && (meta.rev || 0) > (await syncedRev()) && (meta.rev || 0) !== record.rev) {
    await local.set({ syncState: 'pending' });
    return 'pending';
  }
  const payload = JSON.stringify(record);
  const stale = Object.keys(await sync.get(null)).filter((k) => k.startsWith('vault_'));
  if (payload.length > SYNC_LIMIT) {
    await sync.remove(stale);
    await local.set({ syncState: 'full' });
    return 'full';
  }
  const items = { vault_meta: { updatedAt: record.updatedAt, rev: record.rev || 0, parts: Math.ceil(payload.length / SYNC_CHUNK) } };
  for (let i = 0; i * SYNC_CHUNK < payload.length; i++) {
    items[`vault_${i}`] = payload.slice(i * SYNC_CHUNK, (i + 1) * SYNC_CHUNK);
  }
  try {
    await sync.set(items);
    const leftover = stale.filter((k) => !(k in items));
    if (leftover.length) await sync.remove(leftover);
    await local.set({ syncState: 'ok', syncedRev: record.rev || 0 });
    return 'ok';
  } catch {
    await local.set({ syncState: 'error' });
    clearTimeout(pushTimer);
    pushTimer = setTimeout(flushSync, 60_000);
    return 'error';
  }
}

async function clearSync() {
  const keys = Object.keys(await sync.get(null)).filter((k) => k.startsWith('vault_'));
  if (keys.length) await sync.remove(keys);
  await local.set({ syncState: 'off', syncedRev: 0 });
}

export async function pullSync() {
  if (!(await getSettings()).sync) return false;
  const remote = await readRemote();
  if (!remote) return false;
  const current = await getRecord();
  const seen = await syncedRev();
  if (current) {
    const unpushed = (current.rev || 0) > seen;
    if (unpushed || (remote.rev || 0) <= seen || !sameVault(remote, current)) return false;
  }
  await local.set({ record: remote, syncedRev: remote.rev || 0 });
  return true;
}

export async function syncState() {
  return (await local.get('syncState')).syncState || 'off';
}
