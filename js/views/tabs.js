import * as vault from '../vault.js';
import { h, icon, SAVE_FAILED } from '../ui.js';
import { uid } from '../defaults.js';

// Save every tab of a window into a new folder, in one click.

const TABS = { permissions: ['tabs'] };

export const hasTabsAccess = () => chrome.permissions.contains(TABS).catch(() => false);

// Web pages only, each address once.
export function saveable(tabs) {
  const seen = new Set();
  return tabs.filter((t) => {
    if (!vault.isWebUrl(t.url) || seen.has(t.url)) return false;
    seen.add(t.url);
    return true;
  });
}

const allSaved = (app, tabs) => {
  const urls = new Set(app.data.bookmarks.map((b) => b.url));
  return tabs.length > 0 && tabs.every((t) => urls.has(t.url));
};

function savedIn(app, tabs) {
  const ids = new Set(tabs.map((t) => app.data.bookmarks.find((b) => b.url === t.url)?.folderId));
  return ids.size === 1 ? app.data.folders.find((f) => ids.has(f.id)) : null;
}

function folderName(app, incognito) {
  const day = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const base = `${incognito ? 'Incognito tabs' : 'Tabs'} · ${day}`;
  const taken = new Set(app.data.folders.map((f) => f.name.toLowerCase()));
  let name = base;
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${base} (${n})`;
  return name;
}

async function save(app, tabs, total, incognito) {
  const at = Date.now();
  const folder = { id: uid(), name: folderName(app, incognito), createdAt: at, tabs: { at, total } };
  const marks = tabs.map((t) => ({ id: uid(), title: t.title || t.url, url: t.url, folderId: folder.id, createdAt: at, visits: 0 }));
  app.data.folders.push(folder);
  app.data.bookmarks.push(...marks);
  try {
    await app.persist();
  } catch {
    app.data.folders = app.data.folders.filter((f) => f !== folder);
    app.data.bookmarks = app.data.bookmarks.filter((b) => b.folderId !== folder.id);
    app.toast(SAVE_FAILED);
    return null;
  }
  app.ui.folder = folder.id;
  return folder;
}

async function undo(app, folderId) {
  for (const b of app.data.bookmarks.filter((x) => x.folderId === folderId)) vault.remove(app.data, 'bookmarks', b.id);
  vault.remove(app.data, 'folders', folderId);
  if (app.ui.folder === folderId) app.ui.folder = 'all';
  await app.persist().catch(() => app.toast(SAVE_FAILED));
}

async function rename(app, folder, name) {
  const clean = name.trim().slice(0, 40);
  if (!clean || clean === folder.name) return;
  if (app.data.folders.some((f) => f !== folder && f.name.toLowerCase() === clean.toLowerCase())) {
    app.toast('A folder with that name already exists');
    return;
  }
  folder.name = clean;
  folder.updatedAt = Date.now();
  await app.persist().catch(() => app.toast(SAVE_FAILED));
}

export async function openAll(app, folderId) {
  const marks = app.data.bookmarks.filter((b) => b.folderId === folderId && vault.isWebUrl(b.url));
  if (!marks.length) return;
  const incognito = app.win.incognito || app.mode === 'incognito';
  if (incognito && !app.win.incognito && !(await chrome.extension.isAllowedIncognitoAccess())) {
    app.toast('Turn on "Allow in Incognito" for this extension in chrome://extensions');
    return;
  }
  if (!incognito) {
    const now = Date.now();
    for (const b of marks) { b.visits = (b.visits || 0) + 1; b.lastVisited = now; }
    await app.persist().catch(() => {});
  }
  await chrome.windows.create({ url: marks.map((b) => b.url), incognito });
  if (!app.inTab) window.close();
}

// Line above a folder made from tabs: when it was saved, and Open all.
export function sessionHead(app, folderId) {
  const folder = app.data.folders.find((f) => f.id === folderId);
  if (!folder?.tabs) return null;
  const n = app.data.bookmarks.filter((b) => b.folderId === folderId).length;
  const time = new Date(folder.tabs.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return h('div', { class: 'session-head' },
    h('span', { class: 'grow muted' }, `${time} · ${n} of ${folder.tabs.total} tabs`),
    n > 0 && h('button', { type: 'button', class: 'btn small', onClick: () => openAll(app, folderId) }, icon('open', 14), `Open all ${n}`)
  );
}

function permissionDialog(app, onAllowed) {
  const close = () => scrim.remove();
  const scrim = h('div', { class: 'scrim' },
    h('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'tabs-access-title' },
      h('span', { class: 'dialog-icon' }, icon('tabs', 20)),
      h('h2', { id: 'tabs-access-title' }, 'Let Tuckmark read your open tabs'),
      h('p', null, `To save ${app.full ? 'tabs from your other windows' : 'all tabs'}, Tuckmark needs each tab’s title and address. Chrome asks next and calls this “Read your browsing history”.`),
      h('p', null, 'Tuckmark reads tabs only when you press Save, and encrypts them before storing.'),
      h('div', { class: 'dialog-actions' },
        h('button', { type: 'button', class: 'btn', onClick: close }, 'Not now'),
        h('button', {
          type: 'button', class: 'btn primary',
          onClick: async () => {
            const granted = await chrome.permissions.request(TABS).catch(() => false);
            close();
            onAllowed(granted);
          }
        }, 'Continue')
      )
    )
  );
  scrim.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  document.body.append(scrim);
  scrim.querySelector('.btn.primary').focus();
}

async function otherWindows(app) {
  const wins = await chrome.windows.getAll({ populate: true, windowTypes: ['normal'] });
  return wins.filter((w) => w.id !== app.win.id && w.tabs?.length);
}

function windowLabel(w) {
  if (w.incognito) return 'Incognito window';
  const active = w.tabs.find((t) => t.active) || w.tabs[0];
  const rest = w.tabs.length - 1;
  return `${active.title || active.url}${rest ? ` + ${rest} more` : ''}`;
}

const btn = (label, cls, onClick, extra = {}) => h('button', { type: 'button', class: `btn small ${cls}`, onClick, ...extra }, label);

// The highlighted strip: above the footer in the popup, under the top bar in fullscreen.
export function tabStrip(app) {
  app.ui.tabs ||= { state: 'idle' };
  const ui = app.ui.tabs;
  const el = h('div', { class: 'tab-strip', hidden: true });
  if (app.full && ui.hidden) return el;

  const paint = (ic, tone, head, sub, ...actions) => {
    el.hidden = false;
    el.setAttribute('role', ['saved', 'declined', 'renaming'].includes(ui.state) ? 'status' : 'region');
    el.setAttribute('aria-label', 'Open tabs');
    el.replaceChildren(...[
      h('span', { class: `strip-tile ${tone || ''}` }, icon(ic, app.full ? 20 : 16)),
      h('span', { class: 'grow clip' }, h('span', { class: 'ellipsis block strong' }, head), sub && h('small', { class: 'ellipsis block' }, sub)),
      ...actions,
      app.full && h('button', {
        type: 'button', class: 'icon-btn', 'aria-label': 'Hide this bar', title: 'Hide this bar until fullscreen opens again',
        onClick: () => { ui.hidden = true; el.hidden = true; }
      }, icon('close', 16))
    ].filter(Boolean));
  };

  const ask = (run) => hasTabsAccess().then((ok) => (ok ? run() : permissionDialog(app, (granted) => {
    if (granted) return run();
    ui.state = 'declined';
    draw();
  })));

  async function saveNow(tabs, total, incognito, windowId) {
    ui.state = 'saving';
    draw();
    const folder = await save(app, tabs, total, incognito);
    Object.assign(ui, folder ? { state: 'saved', folderId: folder.id, count: tabs.length, skipped: total - tabs.length, windowId } : { state: 'idle' });
    app.refresh();
  }

  async function draw() {
    const folder = app.data.folders.find((f) => f.id === ui.folderId);
    if (ui.state === 'saved' && !folder) ui.state = 'idle';

    if (ui.state === 'saved' || ui.state === 'renaming') {
      const where = `to ${folder.name}`;
      if (ui.state === 'renaming') {
        const field = h('input', { class: 'input', value: folder.name, maxLength: 40, 'aria-label': 'Folder name' });
        const done = async () => { await rename(app, folder, field.value); ui.state = 'saved'; app.refresh(); };
        field.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') done();
          if (e.key === 'Escape') { e.stopPropagation(); ui.state = 'saved'; draw(); }
        });
        paint('folder', 'ok', `Saved ${ui.count} tabs`, null, field, btn('Done', 'solid', done));
        field.focus();
        field.select();
        return;
      }
      return paint('check', 'ok', app.full ? `Saved ${ui.count} tabs ${where}` : `Saved ${ui.count} tabs`, app.full ? (ui.skipped ? `Skipped ${ui.skipped}: browser pages like chrome://, and repeats of the same address.` : 'Encrypted before it’s stored.') : where,
        btn('Rename', app.full ? '' : 'plain', () => { ui.state = 'renaming'; draw(); }),
        btn('Undo', app.full ? '' : 'plain', async () => { await undo(app, ui.folderId); app.ui.tabs = { state: 'idle' }; app.refresh(); }));
    }

    const access = await hasTabsAccess();
    if (!el.isConnected && el.dataset.drawn) return;
    el.dataset.drawn = '1';

    if (ui.state === 'declined') {
      return paint('info', '', 'Tabs not saved', app.full ? 'You didn’t allow access to tabs. Nothing else in Tuckmark changes.' : 'You didn’t allow access to tabs',
        btn('Try again', '', () => ask(() => { ui.state = 'idle'; ui.autoSave = !app.full; draw(); })));
    }

    if (app.full) return drawFull(access);

    const all = await chrome.tabs.query({ windowId: app.win.id });
    if (!access) {
      if (all.length < 2) return;
      return paint('tabs', '', 'Tabs open in this window', 'Save them to a new folder',
        btn('Save all', 'solid', () => ask(() => { ui.autoSave = true; draw(); })));
    }
    const tabs = saveable(all);
    if (tabs.length < 2) return;
    if (allSaved(app, tabs)) {
      const home = savedIn(app, tabs);
      return paint('check', 'ok', `All ${tabs.length} tabs are saved`, home ? `in ${home.name}` : 'in your vault',
        home && btn('Open folder', '', () => { app.ui.folder = home.id; app.refresh(); }));
    }
    if (ui.autoSave) {
      ui.autoSave = false;
      return saveNow(tabs, all.length, app.win.incognito, app.win.id);
    }
    const kind = app.win.incognito ? 'incognito tabs' : 'tabs';
    paint('tabs', '', `${tabs.length} ${kind} open in this window`, 'Save them to a new folder',
      btn(ui.state === 'saving' ? 'Saving…' : 'Save all', 'solid', () => ui.state !== 'saving' && saveNow(tabs, all.length, app.win.incognito, app.win.id),
        { disabled: ui.state === 'saving', title: `Save the ${tabs.length} ${kind} in this window to a new folder` }));
  }

  async function drawFull(access) {
    const wins = await otherWindows(app);
    if (!wins.length) return;
    if (!access) {
      return paint('tabs', '', 'Save your open tabs', 'Save every tab from one of your other windows into a new folder.',
        btn('Save tabs', 'solid', () => ask(() => draw())));
    }
    const choices = wins.map((w) => ({ w, tabs: saveable(w.tabs) })).filter((c) => c.tabs.length);
    if (!choices.length) return;
    const from = Number(new URLSearchParams(location.search).get('from'));
    const pick = choices.find((c) => c.w.id === ui.windowPick) || choices.find((c) => c.w.id === from) || choices.find((c) => c.w.focused) || choices[0];
    const done = allSaved(app, pick.tabs);
    const count = pick.tabs.length;
    const tabCount = (n) => `${n} ${n === 1 ? 'tab' : 'tabs'}`;

    let menu = null;
    const picker = h('button', { type: 'button', class: 'btn small picker', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': `Window to save: ${windowLabel(pick.w)}` },
      h('span', { class: 'ellipsis' }, windowLabel(pick.w)), h('span', { class: 'muted nowrap' }, tabCount(count)), icon('chevron', 14));
    const pickWrap = h('span', { class: 'pick-wrap' }, picker);
    const closeMenu = () => { menu?.remove(); menu = null; picker.setAttribute('aria-expanded', 'false'); };
    picker.addEventListener('click', () => {
      if (menu) return closeMenu();
      menu = h('div', { class: 'menu window-menu', role: 'menu', 'aria-label': 'Window to save' },
        choices.map((c) => h('button', {
          type: 'button', role: 'menuitemradio', 'aria-checked': String(c === pick),
          onClick: () => { ui.windowPick = c.w.id; closeMenu(); draw(); }
        },
          icon(c.w.incognito ? 'incognito' : 'tabs', 16),
          h('span', { class: 'grow clip' },
            h('span', { class: 'ellipsis block' }, windowLabel(c.w), ' ', h('span', { class: 'muted' }, tabCount(c.tabs.length))),
            h('small', { class: 'muted ellipsis block' }, c.w.incognito ? 'Titles stay hidden until you save' : [...new Set(c.tabs.map((t) => new URL(t.url).hostname.replace(/^www\./, '')))].slice(0, 3).join(', '))
          ),
          allSaved(app, c.tabs) && h('span', { class: 'muted' }, 'Saved')
        ))
      );
      menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); picker.focus(); } });
      picker.setAttribute('aria-expanded', 'true');
      pickWrap.append(menu);
      menu.querySelector('button').focus();
    });

    paint('tabs', '', 'Save your open tabs', `${wins.length} other ${wins.length === 1 ? 'window' : 'windows'}. Pick one and its tabs go into a new folder.`,
      pickWrap,
      btn(done ? 'Saved' : ui.state === 'saving' ? 'Saving…' : `Save ${tabCount(count)}`, 'solid',
        () => !done && ui.state !== 'saving' && saveNow(pick.tabs, pick.w.tabs.length, pick.w.incognito, pick.w.id),
        { disabled: done || ui.state === 'saving' }));
  }

  draw();
  return el;
}
