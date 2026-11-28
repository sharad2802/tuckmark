import { h, icon, segmented, domainOf, initial } from '../ui.js';

export const MARKS = { amber: '#EF9F27', pink: '#D4537E', blue: '#378ADD', green: '#639922' };

export function brandBar(app) {
  const incognito = app.win.incognito;
  const mark = MARKS[app.data.prefs.mark];
  return h('header', { class: 'bar' },
    h('div', { class: `logo ${incognito ? 'violet' : ''}` },
      icon(incognito ? 'incognito' : 'lock', 15),
      mark && !incognito && h('span', { class: 'mark', style: `background:${mark}` })
    ),
    h('h1', { class: 'bar-title' }, 'Tuckmark'),
    incognito && h('span', { class: 'pill violet' }, 'Incognito window'),
    h('span', { class: 'grow' }),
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

export function footer(app, text, tone) {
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
  return h('footer', { class: 'foot' },
    h('span', { class: `foot-icon ${tone || ''}` }, icon('shield', 14)),
    h('span', null, text),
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

function saveCard(app) {
  if (!app.tab) return null;
  const existing = app.data.bookmarks.find((b) => b.url === app.tab.url);
  const folder = existing && app.data.folders.find((f) => f.id === existing.folderId);
  return h('div', { class: 'save-card' },
    h('div', { class: 'grow clip' },
      h('div', { class: 'ellipsis' }, app.tab.title),
      h('small', { class: 'muted' }, existing ? `Saved in ${folder ? folder.name : 'your vault'}` : `This page · ${domainOf(app.tab.url)}`)
    ),
    existing
      ? h('button', { class: 'btn small', onClick: () => app.go('save', { id: existing.id }) }, 'Edit')
      : h('button', { class: 'btn small primary', onClick: () => app.go('save', { url: app.tab.url, title: app.tab.title }) }, 'Save')
  );
}

export function folderChips(app, items, onPick) {
  const current = app.ui.folder;
  const count = (id) => items.filter((i) => i.folderId === id).length;
  const chip = (id, label) => h('button', {
    type: 'button',
    class: `chip ${current === id ? 'on' : ''}`,
    'aria-pressed': String(current === id),
    onClick: () => onPick(id)
  }, label);
  return h('div', { class: 'chips', role: 'toolbar', 'aria-label': 'Folders' },
    chip('all', `All ${items.length}`),
    app.data.folders.map((f) => chip(f.id, `${f.name} ${count(f.id)}`))
  );
}

export function searchBox(placeholder, value, onInput) {
  const input = h('input', { type: 'search', placeholder, 'aria-label': placeholder, value, onInput: (e) => onInput(e.target.value) });
  return h('label', { class: 'search' }, icon('search', 16), input);
}

function matches(b, q) {
  if (!q) return true;
  const s = q.toLowerCase();
  return b.title.toLowerCase().includes(s) || b.url.toLowerCase().includes(s);
}

export function library(app) {
  app.ui ||= { folder: 'all', q: '' };
  const list = h('div', { class: 'list' });
  const incognito = app.win.incognito || app.mode === 'incognito';

  function fill() {
    const { folder, q } = app.ui;
    const folderName = (id) => app.data.folders.find((f) => f.id === id)?.name || '';
    const rows = app.data.bookmarks
      .filter((b) => (folder === 'all' || b.folderId === folder) && matches(b, q))
      .sort((a, b) => (b.lastVisited || b.createdAt) - (a.lastVisited || a.createdAt));

    if (!rows.length) {
      list.replaceChildren(h('div', { class: 'empty' },
        app.data.bookmarks.length
          ? 'No bookmarks match.'
          : h('span', null, h('strong', null, 'Start your private library'), h('br'), 'Save a page above, or right-click any page and choose Save to Tuckmark.')
      ));
      return;
    }
    list.replaceChildren(...rows.map((b) => h('div', { class: 'row' },
      h('button', { type: 'button', class: 'row-main', title: b.url, onClick: () => app.open(b) },
        h('span', { class: 'avatar' }, initial(b.title)),
        h('span', { class: 'grow clip' },
          h('span', { class: 'ellipsis block' }, b.title),
          h('small', { class: 'muted ellipsis block' }, `${domainOf(b.url)}${folder === 'all' ? ` · ${folderName(b.folderId)}` : ''}`)
        ),
        h('span', { class: `go ${incognito ? 'violet' : ''}` }, icon('open', 16))
      ),
      h('button', { type: 'button', class: 'icon-btn small', 'aria-label': `Edit ${b.title}`, onClick: () => app.go('save', { id: b.id }) }, icon('more', 16))
    )));
  }

  fill();
  return h('div', { class: 'page' },
    brandBar(app),
    sectionTabs(app, 'library'),
    modeSwitch(app),
    h('div', { class: 'pad-x' }, searchBox('Search your vault', app.ui.q, (q) => { app.ui.q = q; fill(); })),
    saveCard(app),
    folderChips(app, app.data.bookmarks, (id) => { app.ui.folder = id; app.refresh(); }),
    list,
    footer(app, incognito ? (app.win.incognito ? "Visits here aren't recorded" : 'Opens in an incognito window') : 'Opens in a normal tab', incognito ? 'violet' : '')
  );
}
