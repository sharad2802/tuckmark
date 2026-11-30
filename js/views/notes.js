import { h, icon, field, relativeDay, dropMenu, SAVE_FAILED } from '../ui.js';
import * as vault from '../vault.js';
import { uid } from '../defaults.js';
import { brandBar, sectionTabs, footer, searchBox } from './library.js';
import { addFolder } from './save.js';
import { noteBody, progress, MARKERS } from './note-body.js';
import { fsShell } from './shell.js';

function preview(body) {
  return body.replace(MARKERS, '').replace(/[*_#>`]/g, '').replace(/\s+/g, ' ').trim();
}

export function notes(app) {
  app.noteQuery ||= '';
  const list = h('div', { class: 'groups' });

  function fill() {
    const q = app.noteQuery.toLowerCase();
    const found = app.data.notes
      .filter((n) => !q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q))
      .sort((a, b) => b.updatedAt - a.updatedAt);

    if (!found.length) {
      list.replaceChildren(h('div', { class: 'empty' },
        app.data.notes.length
          ? 'No notes match.'
          : h('span', null, h('strong', null, 'Write your first private note'), h('br'), 'Notes are encrypted and sorted into the same folders as your bookmarks.')
      ));
      return;
    }

    const groups = app.data.folders
      .map((f) => ({ folder: f, items: found.filter((n) => n.folderId === f.id) }))
      .filter((g) => g.items.length);

    list.replaceChildren(...groups.map(({ folder, items }) => h('section', { class: 'group' },
      h('h3', { class: 'group-title' }, icon('folder', 14), folder.name, h('span', { class: 'muted' }, items.length)),
      items.map((n) => h('button', { type: 'button', class: 'note-card', onClick: () => app.go('noteEdit', { id: n.id }) },
        h('span', { class: 'note-head' },
          h('span', { class: 'strong ellipsis' }, n.title || 'Untitled'),
          h('small', { class: 'muted nowrap' }, relativeDay(n.updatedAt))
        ),
        h('small', { class: 'muted ellipsis block' }, [progress(n.body), preview(n.body)].filter(Boolean).join(' · ') || 'Empty note')
      ))
    )));
  }

  fill();
  return h('div', { class: 'page' },
    brandBar(app),
    sectionTabs(app, 'notes'),
    h('div', { class: 'pad-x search-row toolbar-row' },
      searchBox('Search notes', app.noteQuery, (q) => { app.noteQuery = q; fill(); }),
      h('button', { class: 'btn small primary', onClick: () => app.go('noteEdit', {}) }, icon('plus', 16), 'New note')
    ),
    list,
    footer(app)
  );
}

const FONTS = [['sans', 'Sans'], ['serif', 'Serif'], ['mono', 'Mono']];

export function noteEdit(app) {
  const data = app.data;
  let note = data.notes.find((n) => n.id === app.params.id);
  const fresh = !note;
  if (!note) {
    const folderId = data.folders.some((f) => f.id === data.prefs.lastFolderId) ? data.prefs.lastFolderId : data.folders[0]?.id;
    note = { id: uid(), title: '', body: '', folderId, updatedAt: Date.now() };
  }

  const status = h('span', { class: 'grow ellipsis' }, fresh ? 'New note · encrypted when saved' : 'Saved · encrypted');
  const title = h('input', { class: 'note-title', placeholder: 'Title', value: note.title, maxLength: 200, 'aria-label': 'Title', autofocus: fresh });
  let text = note.body;
  const body = noteBody(text, (value) => { text = value; changed(); });
  const words = h('span');
  const folderRow = h('div', { class: 'pad-x' });
  let timer;

  const countWords = () => {
    words.textContent = progress(text) || (() => {
      const n = text.replace(MARKERS, '').trim().split(/\s+/).filter(Boolean).length;
      return `${n} ${n === 1 ? 'word' : 'words'}`;
    })();
  };

  async function store() {
    note.title = title.value.trim();
    note.body = text;
    note.updatedAt = Date.now();
    if (!data.notes.includes(note)) {
      if (!note.title && !note.body.trim()) return;
      data.notes.push(note);
      app.params = { id: note.id };
    }
    try {
      await app.persist();
    } catch {
      status.textContent = 'Couldn’t save the last change. Keep typing to retry';
      status.classList.add('error');
      return;
    }
    status.classList.remove('error');
    status.textContent = 'Saved · encrypted';
  }

  function changed() {
    status.textContent = 'Saving…';
    countWords();
    clearTimeout(timer);
    timer = setTimeout(store, 500);
  }

  const folderName = () => data.folders.find((f) => f.id === note.folderId)?.name || 'No folder';
  const folderBtn = h('button', { type: 'button', class: 'btn small folder-btn', 'aria-haspopup': 'menu', 'aria-label': `Folder: ${folderName()}` },
    icon('folder', 14), h('span', { class: 'ellipsis' }, folderName()), h('span', { class: 'chev' }, icon('chevron', 14)));

  function moveTo(folder) {
    note.folderId = folder.id;
    data.prefs.lastFolderId = folder.id;
    folderBtn.setAttribute('aria-label', `Folder: ${folder.name}`);
    folderBtn.children[1].textContent = folder.name;
    folderRow.replaceChildren();
    changed();
  }

  function newFolder() {
    const input = h('input', { class: 'input', placeholder: 'Folder name', maxLength: 40 });
    const create = () => input.value.trim() && moveTo(addFolder(app, input.value));
    input.addEventListener('keydown', (e) => e.key === 'Enter' && (e.preventDefault(), create()));
    folderRow.replaceChildren(h('div', { class: 'inline-form' }, field('New folder', input),
      h('button', { type: 'button', class: 'btn small primary', onClick: create }, 'Create'),
      h('button', { type: 'button', class: 'link small', onClick: () => folderRow.replaceChildren() }, 'Cancel')
    ));
    input.focus();
  }

  folderBtn.addEventListener('click', () => dropMenu(folderBtn, 'Move to folder', [
    ...data.folders.map((f) => ({ label: f.name, on: f.id === note.folderId, lead: icon('folder', 16), run: () => moveTo(f) })),
    '-',
    { label: 'New folder…', lead: icon('plus', 16), run: newFolder }
  ]));

  const editor = h('div', { class: `note-editor font-${note.font || 'sans'}` });
  const fontBtn = h('button', { type: 'button', class: 'font-btn', 'aria-haspopup': 'menu' });
  const paintFont = () => {
    const name = FONTS.find(([id]) => id === (note.font || 'sans'))[1];
    fontBtn.setAttribute('aria-label', `Font: ${name}`);
    fontBtn.replaceChildren(h('span', { class: `aa font-${note.font || 'sans'}` }, 'Aa'), name, icon('chevron', 12));
    editor.className = `note-editor font-${note.font || 'sans'}`;
  };
  paintFont();
  fontBtn.addEventListener('click', () => dropMenu(fontBtn, 'Font', FONTS.map(([id, name]) => ({
    label: name, on: id === (note.font || 'sans'), lead: h('span', { class: `aa font-${id}` }, 'Aa'),
    run: () => {
      if (id === 'sans') delete note.font;
      else note.font = id;
      paintFont();
      changed();
    }
  }))));

  async function remove() {
    clearTimeout(timer);
    const existed = data.notes.includes(note);
    vault.remove(data, 'notes', note.id);
    try {
      await app.persist();
    } catch {
      if (existed) data.notes.push(note);
      delete data.deleted[note.id];
      status.textContent = SAVE_FAILED;
      status.classList.add('error');
      return;
    }
    app.go('notes');
    if (existed) {
      app.toast(`Deleted “${note.title || 'Untitled'}”`, [['Undo', async () => {
        delete data.deleted[note.id];
        data.notes.push(note);
        await app.persist().catch(() => app.toast(SAVE_FAILED));
        app.refresh();
      }]]);
    }
  }

  async function openInTab() {
    clearTimeout(timer);
    await store();
    app.openInTab('noteEdit', note.id);
  }

  async function back() {
    clearTimeout(timer);
    await store();
    app.go('notes');
  }

  const deleteBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Delete note', onClick: remove }, icon('trash', 17));
  title.addEventListener('input', changed);
  countWords();

  const tool = (label, name, run) => h('button', { type: 'button', class: 'icon-btn small', 'aria-label': label, title: label, onClick: run }, name);
  const sep = () => h('span', { class: 'tool-sep' });

  editor.append(
    title,
    h('div', { class: 'note-tools' },
      tool('Bold', h('b', null, 'B'), () => body.wrap('**')),
      tool('Italic', h('i', null, 'I'), () => body.wrap('_')),
      sep(),
      tool('Bulleted list', icon('bullets', 16), () => body.toggle('bullet')),
      tool('Numbered list', icon('numbers', 16), () => body.toggle('number')),
      tool('Checklist', icon('checklist', 16), () => body.toggle('check')),
      sep(),
      tool('Link', icon('link', 16), () => body.wrap('[', '](https://)')),
      h('span', { class: 'grow' }),
      fontBtn
    ),
    body.el
  );

  return h('div', { class: 'page' },
    h('header', { class: 'bar' },
      !app.full && h('button', { class: 'icon-btn', 'aria-label': 'Back to notes', onClick: back }, icon('back')),
      folderBtn,
      h('span', { class: 'grow' }),
      !app.inTab && h('button', { type: 'button', class: 'btn small', onClick: openInTab }, icon('open', 14), 'Open in a tab'),
      deleteBtn
    ),
    folderRow,
    editor,

    h('footer', { class: 'foot', role: 'status' },
      h('span', { class: 'foot-icon' }, icon('lock', 14)),
      status,
      words
    )
  );
}

// Fullscreen: list of notes on the left, the open note on the right.
export function notesFull(app) {
  app.ui ||= { folder: 'all', q: '' };
  app.noteQuery ||= '';
  const folder = app.ui.noteFolder || 'all';
  const q = app.noteQuery.toLowerCase();
  const found = app.data.notes
    .filter((n) => (folder === 'all' || n.folderId === folder) && (!q || n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q)))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  if (app.view === 'notes') app.params = found[0] ? { id: found[0].id } : null;
  const openId = app.params?.id;

  const search = h('input', {
    type: 'search', placeholder: 'Search notes', 'aria-label': 'Search notes', value: app.noteQuery,
    onInput: (e) => { app.noteQuery = e.target.value; app.go('notes'); }
  });
  const name = folder === 'all' ? 'All notes' : app.data.folders.find((f) => f.id === folder)?.name || 'Notes';

  const list = h('div', { class: 'fs-note-list' },
    found.length
      ? found.map((n) => h('button', { type: 'button', class: `fs-note-item ${n.id === openId ? 'on' : ''}`, onClick: () => app.go('noteEdit', { id: n.id }) },
          h('span', { class: 'note-head' }, h('span', { class: 'strong ellipsis' }, n.title || 'Untitled'), h('small', { class: 'muted nowrap' }, relativeDay(n.updatedAt))),
          h('small', { class: 'muted ellipsis block' }, [progress(n.body), preview(n.body)].filter(Boolean).join(' · ') || 'Empty note')))
      : h('div', { class: 'empty' }, q ? 'No notes match.' : 'No notes here yet.')
  );

  const editor = app.params ? noteEdit(app) : h('div', { class: 'empty' },
    h('span', null, h('strong', null, 'Write your first private note'), h('br'), 'Notes are encrypted and sorted into the same folders as your bookmarks.'));

  return fsShell(app, {
    nav: 'notes',
    search,
    main: [
      h('div', { class: 'fs-head' },
        h('div', { class: 'grow' }, h('h1', { class: 'fs-title' }, q ? `Results for “${app.noteQuery}”` : name),
          h('span', { class: 'muted' }, `${found.length} ${found.length === 1 ? 'note' : 'notes'} · recently edited first`)),
        h('button', { type: 'button', class: 'btn small primary', onClick: () => app.go('noteEdit', {}) }, icon('plus', 16), 'New note')
      ),
      h('div', { class: 'fs-notes' }, list, h('div', { class: 'fs-note-pane' }, editor))
    ]
  });
}
