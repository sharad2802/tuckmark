import { h, icon, domainOf, initial, relativeDay } from '../ui.js';
import { removeBookmark, sortBookmarks, sortButton, sortHint, currentSort, grip, sortable, placeAt, emptyFolder } from './library.js';
import { tabStrip, openAll } from './tabs.js';
import { imageStrip, noteBroken } from './images.js';
import { fsShell } from './shell.js';
import { resolvePreview } from '../preview.js';
import { setSettings } from '../vault.js';

function matches(b, q) {
  if (!q) return true;
  const s = q.toLowerCase();
  return b.title.toLowerCase().includes(s) || b.url.toLowerCase().includes(s);
}

function siteIcon(app, b, size = 'small') {
  const letter = () => (size === 'inline' ? '' : h('span', { class: size === 'big' ? 'tile-letter' : 'site-letter' }, initial(b.title)));
  if (!app.settings.previews) return letter();
  const img = h('img', { class: size === 'big' ? 'tile-icon' : 'site-icon', alt: '', referrerPolicy: 'no-referrer', src: b.preview?.icon || `${new URL(b.url).origin}/favicon.ico` });
  img.addEventListener('error', () => img.replaceWith(letter()));
  return img;
}

function thumbnail(app, b) {
  const box = h('div', { class: 'thumb' });
  const plain = () => box.replaceChildren(h('span', { class: 'thumb-mark' }, siteIcon(app, b, 'big')));
  if (!app.settings.previews || !(b.preview?.candidates?.length || b.preview?.url)) {
    plain();
    return box;
  }
  box.replaceChildren(h('span', { class: 'spinner' }));
  const seen = new IntersectionObserver(async ([entry]) => {
    if (!entry.isIntersecting) return;
    seen.disconnect();
    let hit = await resolvePreview(b.preview);
    if (!hit) {
      plain();
      // Only count it as broken once every image has had a long time to load.
      hit = await resolvePreview(b.preview, { wait: 15000 });
      if (!hit) return noteBroken(b);
    }
    const img = h('img', { class: 'thumb-img', src: hit.url, alt: '', referrerPolicy: 'no-referrer' });
    const ratio = hit.width / hit.height;
    if (!hit.small && Math.abs(ratio / 1.91 - 1) < 0.15) return box.replaceChildren(img);
    img.classList.add('whole');
    box.replaceChildren(h('img', { class: 'thumb-backdrop', src: hit.url, alt: '', referrerPolicy: 'no-referrer' }), img);
  });
  seen.observe(box);
  return box;
}

export function full(app) {
  app.ui ||= { folder: 'all', q: '' };
  const { data } = app;
  const folderName = (id) => data.folders.find((f) => f.id === id)?.name || '';
  const other = () => (app.win.incognito ? null : app.mode === 'incognito' ? 'normal' : 'incognito');
  const incognito = app.win.incognito || app.mode === 'incognito';

  let rows = [];
  let active = -1;
  let menu = null;
  let view = app.settings.fullView === 'list' ? 'list' : 'grid';
  const body = h('div');
  const heading = h('h1', { class: 'fs-title' });
  const sub = h('span', { class: 'muted' });
  const openAllSlot = h('span', { class: 'fs-title-extra' });

  const closeMenu = () => { menu?.remove(); menu = null; };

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
      if (e.key === 'Escape') { e.stopPropagation(); closeMenu(); trigger.focus(); }
    });
    row.append(menu);
    menu.querySelector('button').focus();
  }

  sortable(body, (id, to) => placeAt(app, rows.find((b) => b.id === id), rows, to));

  const columns = () => (view === 'grid' ? getComputedStyle(body).gridTemplateColumns.split(' ').length : 1);

  function highlight(i) {
    active = rows.length ? Math.max(0, Math.min(i, rows.length - 1)) : -1;
    [...body.children].forEach((el, k) => el.classList.toggle('active', k === active));
    const row = body.children[active];
    row?.scrollIntoView({ block: 'nearest' });
    if (row && document.activeElement !== input && body.contains(document.activeElement)) row.querySelector('.fs-name').focus();
  }

  function fill() {
    const { folder, q } = app.ui;
    rows = sortBookmarks(app, data.bookmarks.filter((b) => (folder === 'all' || b.folderId === folder) && matches(b, q)));
    const reorder = currentSort(app) === 'mine' && !q;
    heading.textContent = q ? `Results for “${q}”` : folder === 'all' ? 'All bookmarks' : folderName(folder);
    const session = !q && data.folders.find((f) => f.id === folder)?.tabs;
    const saved = session && new Date(session.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    sub.textContent = `${rows.length} ${rows.length === 1 ? 'bookmark' : 'bookmarks'} · ${session ? `saved ${saved} from ${session.total} tabs` : sortHint(app)}`;
    openAllSlot.replaceChildren(session && rows.length
      ? h('button', { type: 'button', class: 'btn small', onClick: () => openAll(app, folder) }, icon('open', 14), `Open all ${rows.length}`)
      : '');
    active = -1;
    closeMenu();
    images.update(view === 'grid' ? rows : []);
    body.className = view === 'grid' ? 'fs-grid' : 'fs-rows';
    body.setAttribute('role', view === 'grid' ? 'list' : 'rowgroup');
    table.classList.toggle('as-grid', view === 'grid');
    table.classList.toggle('is-empty', !rows.length);

    const picked = !q && data.folders.find((f) => f.id === folder);
    if (!rows.length && picked) {
      body.replaceChildren(emptyFolder(app, picked, {
        text: h('span', { class: 'block' }, `Bookmarks you save to ${picked.name} show up here. Add one now, or save pages from the toolbar while you browse.`),
        buttons: [
          h('button', { type: 'button', class: 'btn small primary', onClick: () => app.go('save', { folderId: picked.id }) }, icon('plus', 16), 'Add bookmark'),
          h('button', { type: 'button', class: 'btn small', onClick: () => { app.ui.folder = 'all'; app.go('library'); } }, 'Show all bookmarks')
        ]
      }));
      return;
    }
    if (!rows.length) {
      body.replaceChildren(h('div', { class: 'empty' },
        h('span', null, h('strong', null, q ? `No bookmarks match “${q}”` : 'Nothing here yet'), q ? 'Try fewer words, or search all folders' : 'Add a bookmark, or pick another folder'),
        q && h('div', { class: 'empty-actions' }, h('button', { type: 'button', class: 'btn small', onClick: () => { app.ui.q = ''; input.value = ''; fill(); } }, 'Clear search'))
      ));
      return;
    }

    body.replaceChildren(...rows.map((b, i) => {
      const more = h('button', { type: 'button', class: 'icon-btn small', 'aria-label': `More for ${b.title}`, 'aria-haspopup': 'menu' }, icon('more', 16));
      const go = h('button', { type: 'button', class: `icon-btn small ${incognito ? 'go violet' : ''}`, 'aria-label': `Open ${b.title}`, onClick: () => app.open(b) }, icon('open', 16));
      const last = b.lastVisited ? relativeDay(b.lastVisited) : 'Never';
      const item = view === 'grid'
        ? h('article', { class: 'fs-card', role: 'listitem', 'data-id': b.id },
            h('button', { type: 'button', class: 'fs-name', title: b.url, onClick: () => app.open(b), onFocus: () => highlight(i) },
              thumbnail(app, b),
              h('span', { class: 'fs-card-title' }, siteIcon(app, b, 'inline'), h('span', { class: 'clamp' }, b.title)),
              h('small', { class: 'muted ellipsis block fs-card-site' }, domainOf(b.url))
            ),
            h('div', { class: 'fs-card-meta' },
              icon('folder', 12), h('span', { class: 'ellipsis' }, folderName(b.folderId)), h('span', { class: 'muted nowrap' }, `· ${last}`),
              h('span', { class: 'grow' }), go, more
            )
          )
        : h('div', { class: 'fs-row', role: 'row', 'data-id': b.id },
            h('div', { role: 'cell', class: 'fs-cell-name' },
              h('button', { type: 'button', class: 'fs-name', title: b.url, onClick: () => app.open(b), onFocus: () => highlight(i) },
                h('span', { class: 'avatar' }, siteIcon(app, b)),
                h('span', { class: 'clip' },
                  h('span', { class: 'ellipsis block fs-label' }, b.title),
                  h('small', { class: 'muted ellipsis block' }, b.url.replace(/^https?:\/\/(www\.)?/, ''))
                )
              )
            ),
            h('div', { role: 'cell', class: 'fs-folder' }, icon('folder', 14), folderName(b.folderId)),
            h('div', { role: 'cell', class: 'fs-muted' }, last),
            h('div', { role: 'cell', class: 'fs-actions' }, go, more)
          );
      if (reorder) (view === 'grid' ? item : item.firstChild).prepend(grip(app, item, b, rows));
      more.addEventListener('click', () => (menu && menu.parentNode === item ? closeMenu() : openMenu(item, b, more)));
      return item;
    }));
  }

  async function setView(next) {
    view = next;
    app.settings = await setSettings({ fullView: next });
    toggle.querySelectorAll('button').forEach((el) => el.setAttribute('aria-pressed', String(el.value === view)));
    fill();
  }

  const toggle = h('div', { class: 'view-toggle', role: 'group', 'aria-label': 'View' },
    [['list', 'rows', 'List'], ['grid', 'grid', 'Thumbnails']].map(([value, ic, label]) =>
      h('button', { type: 'button', value, 'aria-pressed': String(view === value), onClick: () => setView(value) }, icon(ic, 16), label))
  );

  const input = h('input', {
    type: 'search', placeholder: 'Search your vault', 'aria-label': 'Search your vault', value: app.ui.q, autofocus: true,
    onInput: (e) => { app.ui.q = e.target.value; fill(); if (app.ui.q) highlight(0); }
  });

  const images = imageStrip(app);
  const table = h('div', { class: 'fs-table', role: 'table', 'aria-label': 'Bookmarks' },
    h('div', { class: 'fs-row fs-header', role: 'row' },
      h('span', { role: 'columnheader' }, 'Name'),
      h('span', { role: 'columnheader' }, 'Folder'),
      h('span', { role: 'columnheader' }, 'Last opened'),
      h('span', { role: 'columnheader', class: 'hidden-label' }, 'Actions')
    ),
    body
  );

  const page = fsShell(app, {
    nav: 'bookmarks',
    search: input,
    main: [
      tabStrip(app),
      h('div', { class: 'fs-head' },
        h('div', { class: 'grow' }, h('div', { class: 'fs-title-row' }, heading, openAllSlot), sub),
        toggle,
        sortButton(app),
        h('button', { type: 'button', class: 'btn small primary', onClick: () => app.go('save', { folderId: app.ui.folder }) }, icon('plus', 16), 'Add bookmark')
      ),
      images,
      table,
      h('div', { class: 'fs-keys' },
        h('span', null, '↑↓ move'), h('span', null, '⏎ open'),
        !app.win.incognito && h('span', null, `⇧⏎ ${app.mode === 'incognito' ? 'normal tab' : 'open in incognito'}`),
        h('span', null, '/ search'), h('span', null, 'V switch view'), h('span', null, 'Esc exit fullscreen')
      )
    ]
  });

  page.addEventListener('keydown', (e) => {
    if (e.target.classList.contains('grip')) return;
    const typing = e.target.matches('input, textarea, select');
    if ((e.key === 'v' || e.key === 'V') && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
      setView(view === 'grid' ? 'list' : 'grid');
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && (!typing || e.target === input) && !menu) {
      e.preventDefault();
      const step = active < 0 ? 1 : columns();
      highlight(active + (e.key === 'ArrowDown' ? step : -step));
    } else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && view === 'grid' && !typing && !menu) {
      e.preventDefault();
      highlight(active + (e.key === 'ArrowRight' ? 1 : -1));
    } else if (e.key === 'Enter' && e.target === input && rows.length) {
      e.preventDefault();
      app.open(rows[Math.max(active, 0)], e.shiftKey ? other() : null);
    } else if (e.key === 'Escape' && menu) {
      e.preventDefault();
      closeMenu();
    }
  }, true);
  page.addEventListener('click', (e) => {
    if (menu && !menu.parentNode.contains(e.target)) closeMenu();
  });

  fill();
  if (app.ui.q) highlight(0);
  return page;
}
