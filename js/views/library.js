import * as vault from '../vault.js';
import { h, icon, segmented, domainOf, initial, SAVE_FAILED } from '../ui.js';
import { uid } from '../defaults.js';

export const MARKS = { amber: '#EF9F27', pink: '#D4537E', blue: '#378ADD', green: '#639922' };

const SYNC = {
  ok: ['check', 'Synced'],
  pending: ['clock', 'Syncing…'],
  idle: ['check', 'Synced'],
  off: ['lock', 'On this device only'],
  full: ['warn', 'Sync full · stored on this device', true],
  error: ['warn', 'Sync paused · retrying', true]
};

export function brandBar(app) {
  const incognito = app.win.incognito;
  const mark = MARKS[app.data.prefs.mark];
  return h('header', { class: 'bar' },
    h('div', { class: `logo ${incognito ? 'violet' : ''}` },
      icon(incognito ? 'incognito' : 'lock', 14),
      mark && !incognito && h('span', { class: 'mark', style: `background:${mark}` })
    ),
    h('h1', { class: 'bar-title' }, 'Tuckmark'),
    incognito && h('span', { class: 'pill violet' }, 'Incognito window'),
    h('span', { class: 'grow' }),
    !app.win.incognito && h('button', { type: 'button', class: 'btn small go-full', onClick: () => app.goFullscreen() }, icon('expand', 14), 'Go fullscreen'),
    h('button', { class: 'icon-btn', 'aria-label': 'Lock now', title: 'Lock now', onClick: () => app.lock() }, icon('lock')),
    h('button', { class: 'icon-btn', 'aria-label': 'Settings', title: 'Settings', onClick: () => app.go('settings') }, icon('settings'))
  );
}

export function sectionTabs(app, active) {
  const tab = (id, label) => h('button', {
    type: 'button',
    class: active === id ? 'on' : '',
    'aria-current': active === id ? 'page' : null,
    onClick: () => active !== id && app.go(id)
  }, label);
  return h('nav', { class: `tabs ${app.win.incognito ? 'violet' : ''}`, 'aria-label': 'Sections' },
    tab('library', 'Bookmarks'),
    tab('notes', 'Notes')
  );
}

export function syncStatus(app) {
  const el = h('button', { type: 'button', class: 'sync-status', onClick: () => app.go('settings') });
  Promise.all([vault.getSettings(), vault.syncState()]).then(([settings, state]) => {
    const [ic, text, warn] = SYNC[settings.sync ? state : 'off'] || SYNC.ok;
    el.classList.toggle('warn', Boolean(warn));
    el.replaceChildren(icon(ic, 14), text);
  });
  return el;
}

export function lockTimer(app) {
  const timer = h('span');
  const tick = async () => {
    if (!timer.isConnected && timer.dataset.started) return;
    timer.dataset.started = '1';
    const deadline = await app.lockDeadline();
    if (!deadline) {
      timer.textContent = 'Locks when Chrome closes';
      return;
    }
    const s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    if (s === 0) return app.lock();
    timer.textContent = `Locks in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    setTimeout(tick, 1000);
  };
  tick();
  return timer;
}

export function footer(app, note, tone) {
  const timer = lockTimer(app);
  return h('footer', { class: 'foot' },
    note
      ? [h('span', { class: `foot-icon ${tone || ''}` }, icon('shield', 14)), h('span', null, note)]
      : syncStatus(app),
    h('span', { class: 'grow' }),
    timer
  );
}

function modeSwitch(app) {
  if (app.win.incognito) {
    return h('div', { class: 'mode' },
      segmented('Open links in', [
        { value: 'normal', label: 'Normal', icon: 'open', disabled: true },
        { value: 'incognito', label: 'Incognito', icon: 'lock' }
      ], 'incognito', () => {}, 'violet'),
      h('small', { class: 'muted' }, 'Links stay in this incognito window.')
    );
  }
  return h('div', { class: 'mode' },
    segmented('Open links in', [
      { value: 'normal', label: 'Normal', icon: 'open' },
      { value: 'incognito', label: 'Incognito', icon: 'incognito' }
    ], app.mode, (v) => app.setMode(v), app.mode === 'incognito' ? 'violet' : '')
  );
}

function defaultFolder(app) {
  const { folders, prefs } = app.data;
  return folders.find((f) => f.id === prefs.lastFolderId) || folders[0];
}

async function undoable(app, label, apply, revert) {
  apply();
  try {
    await app.persist();
  } catch {
    revert();
    app.toast(SAVE_FAILED);
    return app.refresh();
  }
  app.refresh();
  app.toast(label.text, [
    ...(label.change ? [['Change', label.change]] : []),
    ['Undo', async () => {
      revert();
      await app.persist().catch(() => app.toast(SAVE_FAILED));
      app.refresh();
    }]
  ]);
}

export async function quickSave(app) {
  const folder = defaultFolder(app);
  if (!folder) return app.go('save', { url: app.tab.url, title: app.tab.title });
  const preview = await app.previewFor(app.tab.url);
  const bookmark = { id: uid(), title: app.tab.title, url: app.tab.url, folderId: folder.id, createdAt: Date.now(), visits: 0, ...(preview && { preview }) };
  await undoable(app,
    { text: `Saved to ${folder.name}`, change: () => app.go('save', { id: bookmark.id }) },
    () => { app.data.bookmarks.push(bookmark); app.data.prefs.lastFolderId = folder.id; },
    () => { app.data.bookmarks = app.data.bookmarks.filter((b) => b.id !== bookmark.id); }
  );
}

export function removeBookmark(app, bookmark) {
  return undoable(app,
    { text: `Deleted “${bookmark.title}”` },
    () => vault.remove(app.data, 'bookmarks', bookmark.id),
    () => {
      delete app.data.deleted[bookmark.id];
      if (!app.data.bookmarks.includes(bookmark)) app.data.bookmarks.push(bookmark);
    }
  );
}

function saveCard(app) {
  if (!app.tab) return null;
  const existing = app.data.bookmarks.find((b) => b.url === app.tab.url);
  const folder = existing ? app.data.folders.find((f) => f.id === existing.folderId) : defaultFolder(app);
  return h('div', { class: 'save-card' },
    h('div', { class: 'grow clip' },
      h('div', { class: 'ellipsis' }, app.tab.title),
      existing
        ? h('small', { class: 'saved ellipsis block' }, `Saved in ${folder ? folder.name : 'your vault'}`)
        : h('small', { class: 'muted ellipsis block' }, `This page · ${domainOf(app.tab.url)}${folder ? ` · to ${folder.name}` : ''}`)
    ),
    existing
      ? h('button', { class: 'btn small', onClick: () => app.go('save', { id: existing.id }) }, 'Change')
      : h('button', { class: 'btn small primary', onClick: () => quickSave(app) }, 'Save')
  );
}

export function folderChips(app, items, onPick) {
  const current = app.ui.folder;
  const count = (id) => items.filter((i) => i.folderId === id).length;
  const chip = (id, label, n) => h('button', {
    type: 'button',
    class: `chip ${current === id ? 'on' : ''}`,
    'aria-pressed': String(current === id),
    onClick: () => onPick(id)
  }, label, ' ', h('span', { class: 'count' }, n));
  return h('div', { class: 'chips', role: 'toolbar', 'aria-label': 'Folders' },
    chip('all', 'All', items.length),
    app.data.folders.map((f) => chip(f.id, f.name, count(f.id)))
  );
}

export function searchBox(placeholder, value, onInput, props = {}) {
  const input = h('input', { type: 'search', placeholder, 'aria-label': placeholder, value, onInput: (e) => onInput(e.target.value), ...props });
  return h('label', { class: 'search' }, icon('search', 16), input);
}

function matches(b, q) {
  if (!q) return true;
  const s = q.toLowerCase();
  return b.title.toLowerCase().includes(s) || b.url.toLowerCase().includes(s);
}

export function library(app) {
  app.ui ||= { folder: 'all', q: '' };
  const list = h('div', { class: 'list', role: 'list' });
  const keys = h('div', { class: 'keys', hidden: true },
    h('span', null, '↑↓ move'), h('span', null, '⏎ open'),
    !app.win.incognito && h('span', null, `⇧⏎ ${app.mode === 'incognito' ? 'normal tab' : 'incognito'}`),
    h('span', null, '/ search')
  );
  const incognito = app.win.incognito || app.mode === 'incognito';
  let rows = [];
  let active = -1;
  let menu = null;

  const other = () => (app.win.incognito ? null : app.mode === 'incognito' ? 'normal' : 'incognito');

  function closeMenu() {
    menu?.remove();
    menu = null;
  }

  function openMenu(row, b, trigger) {
    closeMenu();
    const mode = other();
    const item = (ic, label, run, danger) => h('button', {
      type: 'button', role: 'menuitem', class: danger ? 'danger' : '',
      onClick: () => { closeMenu(); run(); }
    }, icon(ic, 16), label);
    menu = h('div', { class: 'menu', role: 'menu', 'aria-label': `Actions for ${b.title}` },
      mode && item(mode === 'incognito' ? 'incognito' : 'open', mode === 'incognito' ? 'Open in incognito' : 'Open in a normal tab', () => app.open(b, mode)),
      item('folder', 'Edit or move', () => app.go('save', { id: b.id })),
      h('hr'),
      item('trash', 'Delete', () => removeBookmark(app, b), true)
    );
    menu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeMenu(); trigger.focus(); }
    });
    row.append(menu);
    menu.querySelector('button').focus();
  }

  function highlight(i) {
    active = rows.length ? Math.max(0, Math.min(i, rows.length - 1)) : -1;
    [...list.children].forEach((el, k) => el.classList.toggle('active', k === active));
    const row = list.children[active];
    row?.scrollIntoView({ block: 'nearest' });
    if (row && document.activeElement !== input && list.contains(document.activeElement)) row.querySelector('.row-main').focus();
  }

  function fill() {
    const { folder, q } = app.ui;
    const folderName = (id) => app.data.folders.find((f) => f.id === id)?.name || '';
    rows = app.data.bookmarks
      .filter((b) => (folder === 'all' || b.folderId === folder) && matches(b, q))
      .sort((a, b) => (b.lastVisited || b.createdAt) - (a.lastVisited || a.createdAt));
    active = -1;
    closeMenu();

    if (!rows.length) {
      list.replaceChildren(app.data.bookmarks.length
        ? h('div', { class: 'empty' },
            h('span', null, h('strong', null, q ? `No bookmarks match “${q}”` : 'Nothing in this folder yet'), q ? 'Try fewer words, or search all folders' : 'Save a page here, or pick another folder'),
            h('div', { class: 'empty-actions' },
              h('button', { type: 'button', class: 'btn small', onClick: () => { app.ui.q = ''; app.ui.folder = 'all'; app.refresh(); } }, q ? 'Clear search' : 'Show all')
            ))
        : h('div', { class: 'empty' },
            h('span', null, h('strong', null, 'Start your private library'), 'Save the page you’re on, or right-click any link and choose Save to Tuckmark'),
            app.tab && h('div', { class: 'empty-actions' },
              h('button', { type: 'button', class: 'btn small primary', onClick: () => quickSave(app) }, 'Save this page')
            )));
      return;
    }
    list.replaceChildren(...rows.map((b, i) => {
      const more = h('button', { type: 'button', class: 'icon-btn small', 'aria-label': `More for ${b.title}`, 'aria-haspopup': 'menu' }, icon('more', 16));
      const row = h('div', { class: 'row', role: 'listitem' },
        h('button', { type: 'button', class: 'row-main', title: b.url, onClick: () => app.open(b), onFocus: () => highlight(i) },
          h('span', { class: 'avatar' }, initial(b.title)),
          h('span', { class: 'grow clip' },
            h('span', { class: 'ellipsis block' }, b.title),
            h('small', { class: 'muted ellipsis block' }, `${domainOf(b.url)}${folder === 'all' ? ` · ${folderName(b.folderId)}` : ''}`)
          ),
          h('span', { class: `go ${incognito ? 'violet' : ''}` }, icon('open', 16))
        ),
        more
      );
      more.addEventListener('click', () => (menu && menu.parentNode === row ? closeMenu() : openMenu(row, b, more)));
      return row;
    }));
  }

  const search = searchBox('Search your vault', app.ui.q, (q) => { app.ui.q = q; fill(); if (q) highlight(0); }, { autofocus: true });
  const input = search.querySelector('input');
  input.addEventListener('focus', () => { keys.hidden = false; });
  input.addEventListener('blur', () => { keys.hidden = true; });

  const page = h('div', { class: 'page' },
    brandBar(app),
    sectionTabs(app, 'library'),
    modeSwitch(app),
    h('div', { class: 'pad-x' }, search),
    saveCard(app),
    folderChips(app, app.data.bookmarks, (id) => { app.ui.folder = id; app.refresh(); }),
    keys,
    list,
    footer(app, app.win.incognito ? "Visits here aren't recorded" : null, app.win.incognito ? 'violet' : '')
  );

  page.addEventListener('keydown', (e) => {
    const typing = e.target.matches('input, textarea, select');
    if (e.key === '/' && !typing) {
      e.preventDefault();
      input.focus();
    } else if (e.key === 'ArrowDown' && (typing ? e.target === input : true) && !menu) {
      e.preventDefault();
      highlight(active + 1);
    } else if (e.key === 'ArrowUp' && (typing ? e.target === input : true) && !menu) {
      e.preventDefault();
      highlight(active - 1);
    } else if (e.key === 'Enter' && e.target === input && rows.length) {
      e.preventDefault();
      const b = rows[Math.max(active, 0)];
      app.open(b, e.shiftKey ? other() : null);
    } else if (e.key === 'Escape' && menu) {
      closeMenu();
    }
  });
  page.addEventListener('click', (e) => {
    if (menu && !menu.parentNode.contains(e.target)) closeMenu();
  });

  fill();
  if (app.ui.q) highlight(0);
  return page;
}
