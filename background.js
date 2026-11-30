import { flushSync } from './js/vault.js';

const MENU = 'save-to-vault';

function createMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU,
      title: 'Save to Tuckmark',
      contexts: ['page', 'link'],
      documentUrlPatterns: ['http://*/*', 'https://*/*']
    });
  });
}

chrome.runtime.onInstalled.addListener(createMenu);
chrome.runtime.onStartup.addListener(createMenu);
chrome.alarms.create('auto-lock', { periodInMinutes: 1 });

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU) return;
  const url = info.linkUrl || info.pageUrl;
  if (!/^https?:/.test(url || '')) return;
  const title = info.linkUrl ? info.selectionText || info.linkUrl : tab?.title || url;
  await chrome.storage.session.set({ pendingSave: { url, title } });
  try {
    await chrome.action.openPopup();
  } catch {
    chrome.action.setBadgeBackgroundColor({ color: '#272343' });
    chrome.action.setBadgeText({ text: '1' });
  }
});

chrome.alarms.onAlarm.addListener(async ({ name }) => {
  if (name !== 'auto-lock') return;
  await flushSync();
  const [{ settings }, { unlocked, activity }] = await Promise.all([
    chrome.storage.local.get('settings'),
    chrome.storage.session.get(['unlocked', 'activity'])
  ]);
  const minutes = settings?.autoLock ?? 5;
  const last = activity || unlocked?.at || 0;
  if (unlocked && minutes > 0 && Date.now() - last > minutes * 60_000) {
    await chrome.storage.session.remove(['unlocked', 'activity']);
  }
});
