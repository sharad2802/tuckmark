import { h, icon, segmented, logoMark } from '../ui.js';
import { MARKS, syncStatus, lockTimer } from './library.js';
import { addFolder } from './save.js';
import { folderMenu, moreButton, renameIn } from './folders.js';

export async function isFullscreen() {
  try {
    return (await chrome.windows.getCurrent()).state === 'fullscreen';
  } catch {
    return false;
  }
}

export async function setFullscreen(on) {
  const win = await chrome.windows.getCurrent();
  await chrome.windows.update(win.id, { state: on ? 'fullscreen' : 'maximized' });
}

const sideItem = (ic, label, count, on, onClick, cls = '') => h('button', {
  type: 'button', class: `fs-side-item ${cls} ${on ? 'on' : ''}`, 'aria-pressed': String(on), onClick
}, icon(ic, 16), h('span', { class: 'grow ellipsis' }, label), h('span', { class: 'count' }, count));

function folders(app, nav) {
  const { data } = app;
  const key = nav === 'notes' ? 'noteFolder' : 'folder';
  const items = nav === 'notes' ? data.notes : data.bookmarks;
  const current = app.ui[key] || 'all';
  const home = nav === 'notes' ? 'notes' : 'library';
  const pick = (id) => { app.ui[key] = id; app.go(home); };

  const folderRow = (folder, item) => {
    const more = moreButton(folder);
    const row = h('div', { class: 'fs-folder-row' }, item, more);
    more.addEventListener('click', () => {
      if (row.querySelector('.folder-menu')) return;
      row.append(folderMenu(app, folder, { trigger: more, onRename: () => renameIn(app, folder, row, () => app.go(home)) }));
      row.querySelector('.folder-menu button').focus();
    });
    return row;
  };

  const add = h('div', { class: 'fs-new' });
  const showAdd = () => {
    const field = h('input', { class: 'input', placeholder: 'Folder name', 'aria-label': 'New folder name', maxLength: 40 });
    field.addEventListener('keydown', async (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); reset(); }
      if (e.key !== 'Enter' || !field.value.trim()) return;
      const folder = addFolder(app, field.value);
      app.ui[key] = folder.id;
      await app.persist().catch(() => app.toast('Couldn’t save the folder. Try again.'));
      app.go(home);
    });
    add.replaceChildren(field);
    field.focus();
  };
  const reset = () => add.replaceChildren(h('button', { type: 'button', class: 'fs-side-item dashed', onClick: showAdd }, icon('plus', 16), 'New folder'));
  reset();

  return [
    h('div', { class: 'fs-label-small' }, 'Folders'),
    h('div', { class: 'fs-folders' },
      sideItem('folder', nav === 'notes' ? 'All notes' : 'All bookmarks', items.length, current === 'all', () => pick('all'), 'folder'),
      data.folders.map((f) => folderRow(f, sideItem('folder', f.name, items.filter((x) => x.folderId === f.id).length, current === f.id, () => pick(f.id), 'folder'))),
      add
    )
  ];
}

// Sidebar and top bar shared by every screen of the fullscreen window.
export function fsShell(app, { nav, search, main }) {
  app.ui ||= { folder: 'all', q: '' };
  const { data } = app;
  const mark = MARKS[data.prefs.mark];

  search ||= h('input', {
    type: 'search', placeholder: 'Search your vault', 'aria-label': 'Search your vault',
    onInput: (e) => { app.ui.q = e.target.value; app.go('library'); }
  });

  const fsButton = h('button', { type: 'button', class: 'btn small' });
  const paintFs = async () => {
    const on = await isFullscreen();
    fsButton.replaceChildren(...[icon(on ? 'shrink' : 'expand', 16), on ? 'Exit fullscreen' : 'Go fullscreen', on && h('span', { class: 'kbd' }, 'Esc')].filter(Boolean));
    fsButton.onclick = async () => { await setFullscreen(!on); setTimeout(paintFs, 300); };
  };
  paintFs();

  const page = h('div', { class: 'fs' },
    h('aside', { class: 'fs-side', 'aria-label': 'Library' },
      h('div', { class: 'fs-brand' },
        h('div', { class: `logo ${app.win.incognito ? 'violet' : ''}` }, app.win.incognito ? icon('incognito', 16) : logoMark(22), mark && !app.win.incognito && h('span', { class: 'mark', style: `background:${mark}` })),
        h('span', { class: 'bar-title' }, 'Tuckmark')
      ),
      h('nav', { class: 'fs-nav', 'aria-label': 'Sections' },
        sideItem('open', 'Bookmarks', data.bookmarks.length, nav === 'bookmarks', () => app.go('library')),
        sideItem('note', 'Notes', data.notes.length, nav === 'notes', () => app.go('notes')),
        sideItem('settings', 'Settings', '', nav === 'settings', () => app.go('settings'))
      ),
      nav !== 'settings' && folders(app, nav),
      h('span', { class: 'grow' }),
      h('div', { class: 'fs-status' }, syncStatus(app), h('span', { class: 'fs-timer' }, icon('clock', 14), lockTimer(app)))
    ),
    h('main', { class: 'fs-main' },
      h('div', { class: 'fs-top' },
        h('label', { class: 'search fs-search' }, icon('search', 16), search, h('span', { class: 'kbd' }, '/')),
        h('span', { class: 'grow' }),
        h('div', { class: 'fs-mode' }, app.win.incognito
          ? segmented('Open links in', [{ value: 'normal', label: 'Normal', icon: 'open', disabled: true }, { value: 'incognito', label: 'Incognito', icon: 'incognito' }], 'incognito', () => {}, 'violet')
          : segmented('Open links in', [{ value: 'normal', label: 'Normal', icon: 'open' }, { value: 'incognito', label: 'Incognito', icon: 'incognito' }], app.mode, (v) => app.setMode(v), app.mode === 'incognito' ? 'violet' : '')),
        fsButton,
        h('button', { class: 'icon-btn', 'aria-label': 'Lock now', title: 'Lock now', onClick: () => app.lock() }, icon('lock'))
      ),
      main
    )
  );

  page.addEventListener('keydown', async (e) => {
    if (e.defaultPrevented) return;
    const typing = e.target.matches('input, textarea, select');
    if (e.key === '/' && !typing) {
      e.preventDefault();
      search.focus();
    } else if (e.key === 'Escape' && await isFullscreen()) {
      await setFullscreen(false);
      setTimeout(paintFs, 300);
    }
  });
  return page;
}
