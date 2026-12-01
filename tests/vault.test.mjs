import './chrome-mock.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as vault from '../js/vault.js';
import { boxSize, normalizeRecoveryCode, strength, similar } from '../js/crypto.js';

const REAL = 'maple river window ninety';
const DECOY = 'sunny garden lantern';

async function fresh() {
  await vault.flushSync();
  await chrome.storage.local.clear();
  await chrome.storage.sync.clear();
  return vault.create(REAL);
}

test('create, unlock, wrong passphrase', async () => {
  const { code, ctx } = await fresh();
  assert.match(code, /^[A-Z0-9]{5}(-[A-Z0-9]{5}){3}$/);
  const opened = await vault.unlock(REAL);
  assert.equal(opened.ctx.slot, ctx.slot);
  assert.equal(opened.data.kind, 'real');
  assert.equal(await vault.unlock('maple river window'), null);
});

test('stored record holds no plaintext', async () => {
  const { ctx, data } = await fresh();
  data.bookmarks.push({ id: 'b1', title: 'Secret page', url: 'https://example.com/secret', folderId: data.folders[0].id });
  await vault.save(ctx, data);
  const raw = JSON.stringify(chrome.storage.local.dump()) + JSON.stringify(chrome.storage.sync.dump());
  assert.ok(!raw.includes('Secret page'));
  assert.ok(!raw.includes('example.com'));
  assert.ok(!raw.includes(REAL));
});

test('both slots stay the same size', async () => {
  const { ctx, data } = await fresh();
  for (let i = 0; i < 200; i++) data.bookmarks.push(bookmark(data));
  await vault.save(ctx, data);
  const { slots } = await vault.getRecord();
  assert.equal(boxSize(slots[0].box), boxSize(slots[1].box));
  assert.ok(boxSize(slots[0].box) > 4096);
});

test('recovery code unlocks the real vault', async () => {
  const { code } = await fresh();
  const messy = code.toLowerCase().replace(/-/g, ' ');
  const opened = await vault.unlockWithRecovery(messy);
  assert.equal(opened.data.kind, 'real');
  assert.equal(await vault.unlockWithRecovery('AAAAA-AAAAA-AAAAA-AAAAA'), null);
});

test('decoy passphrase opens the decoy, real still works', async () => {
  const { ctx, data } = await fresh();
  assert.equal(await vault.enableDecoy(ctx, data, 'not my passphrase', DECOY), 'wrong');
  assert.equal(await vault.enableDecoy(ctx, data, REAL, 'maple river window ninety!'), 'similar');
  assert.equal(await vault.enableDecoy(ctx, data, REAL, DECOY), 'ok');

  const decoy = await vault.unlock(DECOY);
  assert.equal(decoy.data.kind, 'decoy');
  assert.ok(decoy.data.bookmarks.length > 0);
  assert.equal(decoy.data.decoy, undefined);

  const real = await vault.unlock(REAL);
  assert.equal(real.data.kind, 'real');
  assert.ok(real.data.decoy);

  real.data.bookmarks.push({ id: 'x', title: 'Real one', url: 'https://example.org', folderId: real.data.folders[0].id });
  await vault.save(real.ctx, real.data);
  const again = await vault.unlock(DECOY);
  assert.equal(again.data.kind, 'decoy');
  const { slots } = await vault.getRecord();
  assert.equal(boxSize(slots[0].box), boxSize(slots[1].box));

  await vault.disableDecoy(real.ctx, real.data);
  assert.equal(await vault.unlock(DECOY), null);
  assert.equal((await vault.unlock(REAL)).data.kind, 'real');
});

test('recovery code ignores the decoy', async () => {
  await chrome.storage.local.clear();
  const { code, ctx, data } = await vault.create(REAL);
  await vault.enableDecoy(ctx, data, REAL, DECOY);
  const opened = await vault.unlockWithRecovery(code);
  assert.equal(opened.data.kind, 'real');
});

test('change passphrase', async () => {
  const { ctx } = await fresh();
  assert.equal(await vault.changePassphrase(ctx, 'wrong', 'new passphrase here'), 'wrong');
  assert.equal(await vault.changePassphrase(ctx, REAL, 'copper tiger meadow seven'), 'ok');
  assert.equal(await vault.unlock(REAL), null);
  assert.equal((await vault.unlock('copper tiger meadow seven')).data.kind, 'real');
});

test('backup round trip and merge', async () => {
  const { ctx, data } = await fresh();
  data.bookmarks.push({ id: 'a', title: 'A', url: 'https://a.example', folderId: data.folders[0].id });
  data.notes.push({ id: 'n', title: 'Note', body: 'hello', folderId: data.folders[1].id, updatedAt: 1 });
  await vault.save(ctx, data);
  const text = await vault.exportBackup();
  assert.ok(!text.includes('a.example'));

  assert.deepEqual(await vault.readBackup(text, 'nope'), { error: 'passphrase' });
  assert.deepEqual(await vault.readBackup('not json', REAL), { error: 'file' });
  const { data: restored } = await vault.readBackup(text, REAL);

  await fresh();
  const target = (await vault.unlock(REAL)).data;
  target.bookmarks.push({ id: 'b', title: 'B', url: 'https://b.example', folderId: target.folders[0].id });
  vault.merge(target, restored);
  assert.equal(target.bookmarks.length, 2);
  assert.equal(target.notes.length, 1);
  assert.equal(target.folders.length, 3);
});

test('sync copy restores on a new device', async () => {
  await fresh();
  const synced = structuredClone(chrome.storage.sync.dump());
  await chrome.storage.local.clear();
  await chrome.storage.sync.clear();
  await chrome.storage.sync.set(synced);
  assert.equal(await vault.pullSync(), true);
  assert.equal((await vault.unlock(REAL)).data.kind, 'real');
});

test('failed tries lead to a wait', async () => {
  await vault.resetTries();
  let state;
  for (let i = 0; i < 5; i++) state = await vault.failTry();
  assert.ok(state.until > Date.now());
});

test('helpers', () => {
  assert.equal(normalizeRecoveryCode('k7qm2 xw9ta 4hnpr zb6ve'), 'K7QM2-XW9TA-4HNPR-ZB6VE');
  assert.ok(strength('maple river window ninety').score >= 3);
  assert.ok(strength('1234').score <= 1);
  assert.ok(similar('maple river', 'Maple  River'));
  assert.ok(!similar('maple river window', 'sunny garden lantern'));
});

test('a large vault still saves and opens', async () => {
  const { ctx, data } = await fresh();
  for (let i = 0; i < 600; i++) {
    data.bookmarks.push({ id: `b${i}`, title: `Bookmark number ${i} about something`, url: `https://example.com/articles/${i}/a-typical-length-path`, folderId: data.folders[0].id });
  }
  await vault.save(ctx, data);
  const opened = await vault.unlock(REAL);
  assert.equal(opened.data.bookmarks.length, 600);
});

const NEXT = 'copper tiger meadow seven';
const devices = {};
let current = null;

async function useDevice(name) {
  await vault.flushSync();
  if (current) devices[current] = structuredClone(chrome.storage.local.dump());
  const local = chrome.storage.local.dump();
  for (const k of Object.keys(local)) delete local[k];
  Object.assign(local, structuredClone(devices[name] || {}));
  current = name;
}

async function twoDevices() {
  current = null;
  for (const k of Object.keys(devices)) delete devices[k];
  await useDevice('A');
  const a = await fresh();
  await useDevice('B');
  await vault.pullSync();
  const b = await vault.unlock(REAL);
  return { a, b };
}

const mark = (title) => ({ id: `id-${title}`, title, url: `https://example.com/${title}`, folderId: 'f', createdAt: Date.now(), visits: 0 });

test('a stale device cannot bring back an old passphrase', async () => {
  const { a, b } = await twoDevices();
  assert.equal(await vault.changePassphrase(b.ctx, REAL, NEXT, b.data), 'ok');

  await useDevice('A');
  a.data.bookmarks.push(mark('from-a'));
  await vault.save(a.ctx, a.data);

  await useDevice('C');
  await vault.pullSync();
  assert.equal(await vault.unlock(REAL), null);
  const opened = await vault.unlock(NEXT);
  assert.ok(opened);
  assert.ok(opened.data.bookmarks.some((x) => x.title === 'from-a'));
});

test('a stale device cannot bring back an old recovery code', async () => {
  const { a, b } = await twoDevices();
  const fresh_ = await vault.newRecoveryCode(b.ctx, b.data);
  await useDevice('A');
  a.data.bookmarks.push(mark('later'));
  await vault.save(a.ctx, a.data);
  await useDevice('C');
  await vault.pullSync();
  assert.ok(await vault.unlockWithRecovery(fresh_));
});

test('edits on two devices are merged, deletes stay deleted', async () => {
  const { a, b } = await twoDevices();
  a.data.bookmarks.push(mark('shared'));
  await useDevice('A');
  await vault.save(a.ctx, a.data);
  await useDevice('B');
  await vault.save(b.ctx, b.data);
  assert.ok(b.data.bookmarks.some((x) => x.title === 'shared'));
  const gone = 'id-shared';

  b.data.bookmarks.push(mark('from-b'));
  await vault.save(b.ctx, b.data);

  await useDevice('A');
  a.data.bookmarks.push(mark('from-a'));
  vault.remove(a.data, 'bookmarks', gone);
  await vault.save(a.ctx, a.data);
  assert.ok(a.data.bookmarks.some((x) => x.title === 'from-b'), 'A sees B’s bookmark');

  await useDevice('B');
  await vault.save(b.ctx, b.data);
  const titles = b.data.bookmarks.map((x) => x.title);
  assert.ok(titles.includes('from-a') && titles.includes('from-b'));
  assert.ok(!b.data.bookmarks.some((x) => x.id === gone), 'deleted bookmark stays deleted');
});

test('unlocking with a passphrase changed on another device works before syncing', async () => {
  const { a, b } = await twoDevices();
  await useDevice('A');
  a.data.bookmarks.push(mark('unsynced'));
  await useDevice('B');
  await vault.changePassphrase(b.ctx, REAL, NEXT, b.data);
  await useDevice('A');
  const opened = await vault.unlock(NEXT);
  assert.ok(opened, 'new passphrase unlocks the stale device');
});

test('fast autosave stays inside Chrome sync limits', async () => {
  const { ctx, data } = await fresh();
  data.notes.push({ id: 'n1', title: 'Draft', body: '', folderId: data.folders[0].id, updatedAt: Date.now() });
  for (let i = 0; i < 150; i++) {
    data.notes[0].body = `typed ${i}`;
    data.notes[0].updatedAt = Date.now();
    await vault.save(ctx, data);
    assert.notEqual(await vault.syncState(), 'error', `save ${i} hit the sync limit`);
  }
  await vault.flushSync();
  await chrome.storage.local.clear();
  await vault.pullSync();
  const opened = await vault.unlock(REAL);
  assert.equal(opened.data.notes[0].body, 'typed 149');
});

test('restoring a backup skips links that are not web addresses', () => {
  const target = { folders: [], bookmarks: [], notes: [] };
  vault.merge(target, { folders: [], notes: [], bookmarks: [
    { id: 'a', title: 'Fine', url: 'https://example.com/', folderId: 'x' },
    { id: 'b', title: 'Settings', url: 'chrome://settings/passwords', folderId: 'x' },
    { id: 'c', title: 'Script', url: 'javascript:alert(1)', folderId: 'x' }
  ] });
  assert.deepEqual(target.bookmarks.map((b) => b.id), ['a']);
});

// Realistic-looking data: random words and addresses, so compression isn't flattered.
const WORDS = 'river maple window ninety copper tiger meadow seven lantern garden quarterly roadmap design system tokens flight review guide notes pricing chrome extension tabs bookmarks permissions encrypt subtle crypto query current window pull requests release checklist policy store listing hotel beach weekend recipe chai biryani budget invoice spreadsheet interview prep system staff principal manager stories mock architecture cache layer queue worker'.split(' ');
const SITES = ['developer.chrome.com', 'developer.mozilla.org', 'stackoverflow.com', 'github.com', 'www.notion.so', 'docs.google.com', 'medium.com', 'www.youtube.com', 'en.wikipedia.org', 'www.makemytrip.com', 'web.dev', 'news.ycombinator.com'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const words = (n) => Array.from({ length: n }, () => pick(WORDS)).join(' ');
const slug = (n) => Array.from({ length: n }, () => pick(WORDS)).join('-');
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');

function oldPreview(site) {
  const s = slug(4);
  const candidates = [
    { url: `https://${site}/wp-content/uploads/2026/11/${s}-hero-1200x630.jpg`, source: 'og:image', width: 1200, height: 630 },
    { url: `https://${site}/images/social/${s}-twitter-card.png`, source: 'twitter:image', width: null, height: null },
    { url: `https://cdn.${site.replace(/^www\./, '')}/assets/${hex(8)}/${s}-body-2.webp`, source: 'img', width: 1600, height: 900 }
  ];
  return { candidates: candidates.slice(0, 2 + Math.floor(Math.random() * 2)), icon: `https://${site}/apple-touch-icon-180x180.png` };
}

function bookmark(data, preview = true) {
  const site = pick(SITES);
  return {
    id: crypto.randomUUID(), title: words(5 + Math.floor(Math.random() * 6)),
    url: `https://${site}/${slug(3 + Math.floor(Math.random() * 4))}${Math.random() < 0.4 ? `?id=${hex(6)}` : ''}`,
    folderId: pick(data.folders).id, createdAt: Date.now(), visits: 2, lastVisited: Date.now(),
    ...(preview && { preview: oldPreview(site) })
  };
}

// The old box format: no compression, and padding that only doubles.
async function oldSeal(mk, value, minBytes = 0) {
  const body = new TextEncoder().encode(JSON.stringify(value));
  let size = 4096;
  while (size < Math.max(body.length + 4, minBytes)) size *= 2;
  const padded = crypto.getRandomValues(new Uint8Array(size));
  new DataView(padded.buffer).setUint32(0, body.length);
  padded.set(body, 4);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, mk, padded));
  const b64 = (u) => btoa(String.fromCharCode(...u));
  return { iv: b64(iv), data: b64(data) };
}

const syncSize = async () => JSON.stringify(await vault.getRecord()).length;

test('a vault saved before compression still opens, and shrinks on the next save', async () => {
  const { ctx, data } = await fresh();
  for (let i = 0; i < 34; i++) data.bookmarks.push(bookmark(data));
  const record = await vault.getRecord();
  const old = await oldSeal(ctx.mk, data, 65536);
  record.slots[ctx.slot].box = old;
  record.slots[1 - ctx.slot].box = { iv: old.iv, data: old.data };
  await chrome.storage.local.set({ record });
  const before = await syncSize();

  const opened = await vault.load(ctx);
  assert.deepEqual(opened.bookmarks.map((b) => b.title), data.bookmarks.map((b) => b.title));
  await vault.save(ctx, opened);
  const after = await syncSize();
  const { slots } = await vault.getRecord();
  assert.equal(boxSize(slots[0].box), boxSize(slots[1].box));
  assert.ok(after < before / 3, `${before} → ${after}`);
  assert.equal((await vault.unlock(REAL)).data.bookmarks.length, 34);
});

test('the vault shrinks again after deleting, with the decoy kept the same size', async () => {
  const { ctx, data } = await fresh();
  for (let i = 0; i < 400; i++) data.bookmarks.push(bookmark(data));
  await vault.save(ctx, data);
  assert.equal(await vault.enableDecoy(ctx, data, REAL, DECOY), 'ok');
  const big = boxSize((await vault.getRecord()).slots[ctx.slot].box);
  data.bookmarks = data.bookmarks.slice(0, 20);
  await vault.save(ctx, data);
  const { slots } = await vault.getRecord();
  assert.ok(boxSize(slots[ctx.slot].box) < big / 4, `${big} → ${boxSize(slots[ctx.slot].box)}`);
  assert.equal(boxSize(slots[0].box), boxSize(slots[1].box));
  assert.equal((await vault.unlock(DECOY)).data.kind, 'decoy');
});

test('sync room: a vault like the audited one fits, with space for many more', async () => {
  const { ctx, data } = await fresh();
  await vault.setSettings({ sync: true });
  for (let i = 0; i < 34; i++) data.bookmarks.push(bookmark(data));
  const { compactPreviews } = await import('../js/preview.js');
  const raw = JSON.stringify(data).length;
  compactPreviews(data);
  data.deleted ||= {};
  for (let i = 0; i < 45; i++) data.deleted[crypto.randomUUID()] = Date.now();
  data.notes.push({ id: crypto.randomUUID(), title: words(3), body: words(60), updatedAt: Date.now() }, { id: crypto.randomUUID(), title: words(3), body: words(40), updatedAt: Date.now() });
  await vault.save(ctx, data);
  await vault.flushSync();
  const size = await syncSize();
  assert.equal(await vault.syncState(), 'ok');

  let count = data.bookmarks.length;
  while ((await syncSize()) <= 90_000) {
    for (let i = 0; i < 10; i++) data.bookmarks.push(bookmark(data));
    compactPreviews(data);
    await vault.save(ctx, data);
    count += 10;
  }
  console.log(`  34 bookmarks: ${raw} bytes of data before trimming images, ${size} stored for sync. Sync fills at about ${count - 10} bookmarks with images.`);
  assert.ok(count - 10 >= 200, `fills at ${count - 10}`);
  await vault.setSettings({ sync: false });
});
