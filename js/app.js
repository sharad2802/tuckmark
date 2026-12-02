import * as vault from './vault.js';
import * as session from './session.js';
import { h, applyTheme } from './ui.js';
import views from './views/index.js';
import { fsShell } from './views/shell.js';
import { notesFull } from './views/notes.js';
import { capturePreview, compactPreviews } from './preview.js';

const root = document.getElementById('app');
const params = new URLSearchParams(location.search);

export const app = {
  view: 'loading',
  params: {},
  ctx: null,
  data: null,
  settings: null,
  win: { incognito: false, id: undefined },
  tab: null,
  pending: null,
  mode: 'normal',
  inTab: params.has('tab'),
  full: params.has('full'),

  go(view, viewParams = {}) {
    this.view = this.full && view === 'library' ? 'full' : view;
    this.params = viewParams;
    render();
  },

  refresh() {
    render();
  },

  async persist() {
    await vault.save(this.ctx, this.data);
    await session.touch();
  },

  async begin({ ctx, data }) {
    await session.start(ctx);
    await vault.resetTries();
    this.enter(ctx, data);
  },

  enter(ctx, data) {
    this.ctx = ctx;
    this.data = data;
    this.mode = this.win.incognito || params.has('incognito') ? 'incognito' : data.prefs.rememberMode ? data.prefs.openMode : 'normal';
    if (this.pending) {
      const { url, title } = this.pending;
      this.pending = null;
      this.go('save', { url, title });
    } else {
      this.go(params.get('view') || 'library', params.has('id') ? { id: params.get('id') } : {});
    }
    if (compactPreviews(data)) this.persist().catch(() => {});
    this.fillMissingPreview();
  },

  async lock() {
    this.ctx = null;
    this.data = null;
    await session.end();
    this.go('unlock');
  },

  async setMode(mode) {
    this.mode = mode;
    if (this.data.prefs.rememberMode && !this.win.incognito && !params.has('incognito')) {
      this.data.prefs.openMode = mode;
      await this.persist();
    }
    render();
  },

  async open(bookmark, mode) {
    if (!vault.isWebUrl(bookmark.url)) {
      this.toast('Only web addresses can be opened');
      return;
    }
    const incognito = this.win.incognito || (mode || this.mode) === 'incognito';
    if (!incognito) {
      bookmark.visits = (bookmark.visits || 0) + 1;
      bookmark.lastVisited = Date.now();
      await this.persist();
    }
    if (this.win.incognito) {
      await chrome.tabs.create({ url: bookmark.url, windowId: this.win.id });
    } else if (incognito) {
      if (!(await chrome.extension.isAllowedIncognitoAccess())) {
        this.toast('Turn on "Allow in Incognito" for this extension in chrome://extensions');
        return;
      }
      await openInWindow(bookmark.url, true, this.win.id);
    } else if (this.full) {
      await openInWindow(bookmark.url, false, this.win.id);
    } else {
      await chrome.tabs.create({ url: bookmark.url });
    }
    if (!this.inTab) window.close();
  },

  // Brings an open fullscreen library forward instead of opening a second one.
  async goFullscreen() {
    const contexts = await chrome.runtime.getContexts({ contextTypes: ['TAB'] }).catch(() => []);
    const open = contexts.find((c) => new URL(c.documentUrl).searchParams.has('full'));
    if (open) {
      await chrome.tabs.update(open.tabId, { active: true });
      await chrome.windows.update(open.windowId, { focused: true });
    } else {
      const from = `&from=${this.win.id}${this.win.incognito ? '&incognito' : ''}`;
      await chrome.windows.create({ url: chrome.runtime.getURL(`popup.html?tab&full${from}`), state: 'fullscreen' });
    }
    window.close();
  },

  async previewFor(url) {
    if (!this.settings.previews || !this.tab?.id || url !== this.tab.url) return null;
    return Promise.race([capturePreview(this.tab.id), new Promise((r) => setTimeout(() => r(null), 1500))]);
  },

  async fillMissingPreview() {
    const bookmark = this.tab && this.data?.bookmarks.find((b) => b.url === this.tab.url && !b.preview);
    if (!bookmark) return;
    const preview = await this.previewFor(bookmark.url);
    if (!preview || !this.data?.bookmarks.includes(bookmark)) return;
    bookmark.preview = preview;
    bookmark.updatedAt = Date.now();
    await this.persist().catch(() => {});
  },

  openInTab(view, id) {
    chrome.tabs.create({ url: chrome.runtime.getURL(`popup.html?tab&view=${view}${id ? `&id=${encodeURIComponent(id)}` : ''}`) });
    if (!this.inTab) window.close();
  },

  toast(message, actions = []) {
    document.querySelector('.toast')?.remove();
    const el = h('div', { class: 'toast', role: 'status' },
      h('span', null, message),
      actions.map(([label, run]) => h('button', { type: 'button', onClick: () => { el.remove(); run(); } }, label))
    );
    document.body.append(el);
    setTimeout(() => el.remove(), actions.length ? 6000 : 2400);
  },

  async lockDeadline() {
    const minutes = this.settings.autoLock;
    if (!minutes) return null;
    return (await session.lastActivity()) + minutes * 60_000;
  }
};

// In the fullscreen window, every unlocked screen sits inside the sidebar layout.
const FULL_PANES = { settings: 'settings', changePassphrase: 'settings', decoy: 'settings', restore: 'settings', recovery: 'settings', save: 'bookmarks' };

function render() {
  document.querySelector('.drop')?.close();
  const view = views[app.view];
  let node = view ? view(app) : h('div');
  if (app.full) {
    if (app.ctx && FULL_PANES[app.view]) node = fsShell(app, { nav: FULL_PANES[app.view], main: h('div', { class: 'fs-pane' }, node) });
    else if (app.view === 'notes' || app.view === 'noteEdit') node = notesFull(app);
    else if (app.view !== 'full') node = h('div', { class: 'fs-center' }, node);
  }
  root.classList.toggle('wide', app.full);
  root.replaceChildren(node);
  root.querySelector('[autofocus]')?.focus();
}

async function openInWindow(url, incognito, self) {
  const windows = await chrome.windows.getAll({ windowTypes: ['normal'] });
  const fits = windows.filter((w) => w.incognito === incognito && w.id !== self);
  const target = fits.find((w) => w.id === Number(params.get('from'))) || fits.find((w) => w.focused) || fits[0];
  if (!target) return chrome.windows.create({ url, incognito });
  await chrome.tabs.create({ url, windowId: target.id });
  await chrome.windows.update(target.id, { focused: true });
}

async function currentTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab && /^https?:/.test(tab.url || '') ? { id: tab.id, url: tab.url, title: tab.title || tab.url } : null;
  } catch {
    return null;
  }
}

async function takePending() {
  const { pendingSave } = await chrome.storage.session.get('pendingSave');
  if (!pendingSave) return null;
  await chrome.storage.session.remove('pendingSave');
  chrome.action.setBadgeText({ text: '' });
  return pendingSave;
}

async function start() {
  if (app.inTab) document.body.classList.add('in-tab');
  if (app.full) document.body.classList.add('full');
  app.settings = await vault.getSettings();
  applyTheme(app.settings.theme);

  const win = await chrome.windows.getCurrent();
  app.win = { incognito: win.incognito, id: win.id };
  [app.tab, app.pending] = await Promise.all([currentTab(), takePending()]);

  await vault.flushSync();
  await vault.pullSync();
  if (!(await vault.getRecord())) return app.go('setup');

  const ctx = await session.resume(app.settings.autoLock);
  if (!ctx) return app.go('unlock');
  try {
    const data = await vault.load(ctx);
    await session.touch();
    app.enter(ctx, data);
  } catch {
    await session.end();
    app.go('unlock');
  }
}

window.addEventListener('pagehide', () => vault.flushSync());
window.addEventListener('unhandledrejection', () => app.toast('Something went wrong. Your last change may not be saved.'));

session.onEnded(() => {
  if (!app.ctx) return;
  app.ctx = null;
  app.data = null;
  app.go('unlock');
});

const LIVE_VIEWS = ['library', 'full', 'notes'];
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area !== 'local' || !changes.record?.newValue || !app.ctx || !LIVE_VIEWS.includes(app.view)) return;
  const data = await vault.load(app.ctx).catch(() => null);
  if (!data || !app.ctx || JSON.stringify(data) === JSON.stringify(app.data)) return;
  app.data = data;
  app.refresh();
});

document.addEventListener('pointerdown', () => app.ctx && session.touch());
document.addEventListener('keydown', () => app.ctx && session.touch());

start();
