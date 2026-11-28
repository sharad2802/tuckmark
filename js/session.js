import { exportKey, importKey } from './crypto.js';

const store = chrome.storage.session;

export async function start(ctx) {
  await store.set({ unlocked: { key: await exportKey(ctx.mk), slot: ctx.slot, at: Date.now() } });
}

export async function touch() {
  const { unlocked } = await store.get('unlocked');
  if (unlocked) await store.set({ unlocked: { ...unlocked, at: Date.now() } });
}

export async function resume(autoLockMinutes) {
  const { unlocked } = await store.get('unlocked');
  if (!unlocked) return null;
  if (autoLockMinutes > 0 && Date.now() - unlocked.at > autoLockMinutes * 60_000) {
    await end();
    return null;
  }
  return { mk: await importKey(unlocked.key), slot: unlocked.slot, at: unlocked.at };
}

export function end() {
  return store.remove('unlocked');
}

export async function lastActivity() {
  const { unlocked } = await store.get('unlocked');
  return unlocked ? unlocked.at : 0;
}
