import './chrome-mock.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as vault from '../js/vault.js';
import { boxSize, normalizeRecoveryCode, strength, similar } from '../js/crypto.js';

const REAL = 'maple river window ninety';
const DECOY = 'sunny garden lantern';

async function fresh() {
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
  for (let i = 0; i < 200; i++) {
    data.bookmarks.push({ id: `b${i}`, title: `Bookmark number ${i}`, url: `https://example.com/${i}`, folderId: data.folders[0].id });
  }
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
