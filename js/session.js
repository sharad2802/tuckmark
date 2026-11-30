import { exportKey, importKey } from './crypto.js';

const store = chrome.storage.session;

// The key and the last-activity time live under separate names, so recording
// activity can never write a key back after the vault has been locked.

export async function start(ctx) {
  const at = Date.now();
  await store.set({ unlocked: { key: await exportKey(ctx.mk), slot: ctx.slot }, activity: at });
}

export function touch() {
  return store.set({ activity: Date.now() });
}

export async function lastActivity() {
  const { unlocked, activity } = await store.get(['unlocked', 'activity']);
  return unlocked ? activity || unlocked.at || 0 : 0;
}

export async function resume(autoLockMinutes) {
  const { unlocked } = await store.get('unlocked');
  if (!unlocked) return null;
  const at = await lastActivity();
  if (autoLockMinutes > 0 && Date.now() - at > autoLockMinutes * 60_000) {
    await end();
    return null;
  }
  return { mk: await importKey(unlocked.key), slot: unlocked.slot, at };
}

export function end() {
  return store.remove(['unlocked', 'activity']);
}

export function onEnded(callback) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'session' && changes.unlocked && !changes.unlocked.newValue) callback();
  });
}
