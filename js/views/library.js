import * as vault from '../vault.js';
import { h, icon, segmented, domainOf, initial, dropMenu, logoMark, SAVE_FAILED } from '../ui.js';
import { uid } from '../defaults.js';
import { tabStrip } from './tabs.js';
import { folderHead } from './folders.js';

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
      incognito ? icon('incognito', 14) : logoMark(18),
      mark && !incognito && h('span', { class: 'mark', style: `background:${mark}` })
    ),
    h('h1', { class: 'bar-title' }, 'Tuckmark'),
    incognito && h('span', { class: 'pill violet' }, 'Incognito window'),
    h('span', { class: 'grow' }),
    h('button', { class: 'icon-btn', 'aria-label': 'Lock now', title: 'Lock now', onClick: () => app.lock() }, icon('lock')),
    h('button', { class: 'icon-btn', 'aria-label': 'Settings', title: 'Settings', onClick: () => app.go('settings') }, icon('settings'))
  );
}

export function sectionTabs(app, active, extra) {
  const tab = (id, label) => h('button', {
    type: 'button',
    class: active === id ? 'on' : '',
    'aria-current': active === id ? 'page' : null,
    onClick: () => active !== id && app.go(id)
  }, label);
  return h('nav', { class: `tabs ${app.win.incognito ? 'violet' : ''}`, 'aria-label': 'Sections' },
    tab('library', 'Bookmarks'),
    tab('notes', 'Notes'),
    extra && h('span', { class: 'grow' }),
    extra
  );
}

export function syncStatus(app) {
  const el = h('button', { type: 'button', class: 'sync-status', onClick: () => app.go('settings') });
  Promise.all([vault.getSettings(), vault.syncState()]).then(([settings, state]) => {
    const [ic, text, warn] = SYNC[settings.sync ? state : 'off'] || SYNC.ok;
    el.classList.toggle('warn', Boolean(warn));
    el.replaceChildren(icon(ic, 14), h('span', { class: 'ellipsis' }, text));
    el.title = text;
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
  return h('footer', { class: 'foot' },
    !app.full && h('button', { type: 'button', class: 'btn small go-full', onClick: () => app.goFullscreen() }, icon('expand', 14), 'Go fullscreen'),
    h('span', { class: 'grow' }),
    note
      ? h('span', { class: 'foot-note-inline', title: note }, h('span', { class: `foot-icon ${tone || ''}` }, icon('shield', 14)), h('span', { class: 'ellipsis' }, note))
      : syncStatus(app),
    h('span', { 'aria-hidden': 'true' }, '·'),
    lockTimer(app)
  );
}

export const SORTS = [
  ['opened', 'Recently opened', 'recently opened first'],
  ['added', 'Recently added', 'recently added first'],
  ['az', 'Name A–Z', 'name A–Z'],
  ['za', 'Name Z–A', 'name Z–A'],
  ['mine', 'My order', 'your order · drag to rearrange']
];

// Bookmarks never dragged keep their saved order, newest first.
const orderKey = (b) => b.order ?? -b.createdAt;
const byName = (a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' });
const COMPARE = {
  opened: (a, b) => (b.lastVisited || b.createdAt) - (a.lastVisited || a.createdAt),
  added: (a, b) => b.createdAt - a.createdAt,
  az: byName,
  za: (a, b) => byName(b, a),
  mine: (a, b) => orderKey(a) - orderKey(b)
};

export const currentSort = (app) => (COMPARE[app.settings.sort] ? app.settings.sort : 'opened');
export const sortBookmarks = (app, list) => list.sort(COMPARE[currentSort(app)]);
export const sortHint = (app) => SORTS.find(([id]) => id === currentSort(app))[2];

export function sortButton(app, compact) {
  const sort = currentSort(app);
  const label = SORTS.find(([id]) => id === sort)[1];
  const btn = compact
    ? h('button', { type: 'button', class: 'icon-btn sort-btn', 'aria-label': `Sort: ${label}`, title: 'Sort', 'aria-haspopup': 'menu' }, icon('sort', 16))
    : h('button', { type: 'button', class: 'btn small sort-btn', 'aria-haspopup': 'menu' }, icon('sort', 16), label, h('span', { class: 'chev' }, icon('chevron', 14)));
  const pick = async (id) => {
    app.settings = await vault.setSettings({ sort: id });
    app.refresh();
  };
  btn.addEventListener('click', () => dropMenu(btn, 'Sort bookmarks', SORTS.flatMap(([id, name]) =>
    [id === 'mine' && '-', { label: name, on: id === sort, run: () => pick(id) }].filter(Boolean))));
  return btn;
}

// Put `bookmark` at position `to` among `rows`, halfway between its new neighbours.
export async function placeAt(app, bookmark, rows, to) {
  const rest = rows.filter((b) => b !== bookmark);
  const prev = rest[to - 1];
  const next = rest[to];
  const before = { order: bookmark.order, updatedAt: bookmark.updatedAt };
  bookmark.order = prev && next ? (orderKey(prev) + orderKey(next)) / 2 : prev ? orderKey(prev) + 1 : next ? orderKey(next) - 1 : 0;
  bookmark.updatedAt = Date.now();
  try {
    await app.persist();
  } catch {
    Object.assign(bookmark, before);
    app.toast(SAVE_FAILED);
  }
  app.refresh();
  document.querySelector(`[data-id="${bookmark.id}"] .grip`)?.focus();
}

// Drag handle: grab with the mouse, or focus it and use the arrow keys.
export function grip(app, item, bookmark, rows) {
  const at = rows.indexOf(bookmark);
  return h('button', {
    type: 'button', class: 'grip', 'aria-label': `Move ${bookmark.title}`, title: 'Drag to rearrange',
    onPointerdown: () => { item.draggable = true; },
    onPointerup: () => { item.draggable = false; },
    onKeydown: (e) => {
      const step = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      e.stopPropagation();
      if (rows[at + step]) placeAt(app, bookmark, rows, at + step);
    }
  }, icon('grip', 16));
}

// Reorder the children of `container` by dragging; `done` gets the moved id and its new index.
export function sortable(container, done) {
  let dragged = null;
  let from = -1;
  const index = (el) => [...container.children].indexOf(el);
  container.addEventListener('dragstart', (e) => {
    dragged = e.target.closest?.('[data-id]');
    if (!dragged) return;
    from = index(dragged);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', '');
    requestAnimationFrame(() => dragged?.classList.add('dragging'));
  });
  container.addEventListener('dragover', (e) => {
    if (!dragged) return;
    e.preventDefault();
    const over = e.target.closest('[data-id]');
    if (!over || over === dragged || over.parentNode !== container) return;
    const r = over.getBoundingClientRect();
    const across = getComputedStyle(container).display === 'grid';
    const after = across ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
    over[after ? 'after' : 'before'](dragged);
  });
  container.addEventListener('drop', (e) => e.preventDefault());
  container.addEventListener('dragend', () => {
    if (!dragged) return;
    const el = dragged;
    dragged = null;
    el.classList.remove('dragging');
    el.draggable = false;
    if (index(el) !== from) done(el.dataset.id, index(el));
  });
}

export function emptyFolder(app, folder, actions) {
  return h('div', { class: 'empty folder-empty' },
    h('span', { class: 'empty-icon' }, icon('folder', 22)),
    h('span', null, h('strong', null, `Nothing in ${folder.name} yet`), actions.text),
    h('div', { class: 'empty-actions' }, actions.buttons)
  );
}

function modeSwitch(app) {
  if (app.win.incognito) {
    return segmented('Open links in', [
      { value: 'normal', label: 'Normal', icon: 'open', disabled: true },
      { value: 'incognito', label: 'Incognito', icon: 'lock' }
    ], 'incognito', () => {}, 'violet compact');
  }
  return segmented('Open links in', [
      { value: 'normal', label: 'Normal', icon: 'open' },
      { value: 'incognito', label: 'Incognito', icon: 'incognito' }
  ], app.mode, (v) => app.setMode(v), `compact ${app.mode === 'incognito' ? 'violet' : ''}`);
}

function defaultFolder(app) {
  const { folders, prefs } = app.data;
  return folders.find((f) => f.id === prefs.lastFolderId) || folders[0];
}

export async function undoable(app, label, apply, revert) {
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

export async function quickSave(app, folder = defaultFolder(app)) {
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
  const row = h('div', { class: 'chips', role: 'toolbar', 'aria-label': 'Folders' },
    chip('all', 'All', items.length),
    app.data.folders.map((f) => chip(f.id, f.name, count(f.id)))
  );
  requestAnimationFrame(() => {
    const on = row.querySelector('.chip.on');
    if (on && on.offsetLeft + on.offsetWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - 16;
  });
  return row;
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
  const keys = h('div', { class: 'keys', hidden: !app.ui.q },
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
    rows = sortBookmarks(app, app.data.bookmarks.filter((b) => (folder === 'all' || b.folderId === folder) && matches(b, q)));
    const reorder = currentSort(app) === 'mine' && !q;
    active = -1;
    closeMenu();

    const picked = !q && app.data.folders.find((f) => f.id === folder);
    if (!rows.length && picked) {
      list.replaceChildren(emptyFolder(app, picked, {
        text: 'Save the page you’re on, or see everything',
        buttons: [
          app.tab && h('button', { type: 'button', class: 'btn small primary', onClick: () => quickSave(app, picked) }, 'Save this page here'),
          h('button', { type: 'button', class: 'btn small', onClick: () => { app.ui.folder = 'all'; app.refresh(); } }, 'Show all')
        ]
      }));
      return;
    }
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
      const row = h('div', { class: `row ${reorder ? 'movable' : ''}`, role: 'listitem', 'data-id': b.id });
      if (reorder) row.append(grip(app, row, b, rows));
      row.append(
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

  sortable(list, (id, to) => placeAt(app, rows.find((b) => b.id === id), rows, to));

  const search = searchBox('Search your vault', app.ui.q, (q) => { app.ui.q = q; fill(); if (q) highlight(0); }, { autofocus: true });
  const input = search.querySelector('input');
  input.addEventListener('input', () => { keys.hidden = !input.value; });

  const page = h('div', { class: 'page' },
    brandBar(app),
    sectionTabs(app, 'library', modeSwitch(app)),
    h('div', { class: 'pad-x search-row toolbar-row' }, search, sortButton(app, true)),
    saveCard(app),
    folderChips(app, app.data.bookmarks, (id) => { app.ui.folder = id; app.refresh(); }),
    keys,
    app.ui.folder !== 'all' && folderHead(app, app.ui.folder),
    list,
    tabStrip(app),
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
