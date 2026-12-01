import * as vault from '../vault.js';
import { h, icon, SAVE_FAILED } from '../ui.js';
import { undoable } from './library.js';
import { openAll } from './tabs.js';

// Rename and delete a folder. Folders are shared by bookmarks and notes.

const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

function contents(app, folder) {
  const bookmarks = app.data.bookmarks.filter((b) => b.folderId === folder.id);
  const notes = app.data.notes.filter((n) => n.folderId === folder.id);
  const parts = [bookmarks.length && plural(bookmarks.length, 'bookmark'), notes.length && plural(notes.length, 'note')].filter(Boolean);
  return { bookmarks, notes, total: bookmarks.length + notes.length, text: parts.join(' and ') };
}

export async function renameFolder(app, folder, name) {
  const clean = name.trim().slice(0, 40);
  if (!clean || clean === folder.name) return true;
  if (app.data.folders.some((f) => f !== folder && f.name.toLowerCase() === clean.toLowerCase())) {
    app.toast('A folder with that name already exists');
    return false;
  }
  folder.name = clean;
  folder.updatedAt = Date.now();
  await app.persist().catch(() => app.toast(SAVE_FAILED));
  return true;
}

// Swaps `slot` for a name field; Enter saves, Escape cancels.
export function renameIn(app, folder, slot, done) {
  const field = h('input', { class: 'input rename-field', value: folder.name, maxLength: 40, 'aria-label': `New name for ${folder.name}` });
  field.addEventListener('keydown', async (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); done(); }
    if (e.key === 'Enter' && (await renameFolder(app, folder, field.value))) done();
  });
  field.addEventListener('blur', () => field.isConnected && done());
  slot.replaceChildren(field);
  field.focus();
  field.select();
}

function apply(app, folder, target, items) {
  const now = Date.now();
  for (const [kind, list] of [['bookmarks', items.bookmarks], ['notes', items.notes]]) {
    for (const item of list) {
      if (target) Object.assign(item, { folderId: target.id, updatedAt: now });
      else vault.remove(app.data, kind, item.id);
    }
  }
  vault.remove(app.data, 'folders', folder.id);
  const { prefs } = app.data;
  if (prefs.lastFolderId === folder.id) prefs.lastFolderId = target?.id || app.data.folders[0]?.id;
  app.ui.folder = target ? target.id : 'all';
  if (app.ui.noteFolder === folder.id) app.ui.noteFolder = target ? target.id : 'all';
}

function restore(app, folder, items, lastFolderId) {
  const now = Date.now();
  delete app.data.deleted[folder.id];
  if (!app.data.folders.includes(folder)) app.data.folders.push(folder);
  for (const [kind, list] of [['bookmarks', items.bookmarks], ['notes', items.notes]]) {
    for (const item of list) {
      delete app.data.deleted[item.id];
      Object.assign(item, { folderId: folder.id, updatedAt: now });
      if (!app.data[kind].includes(item)) app.data[kind].push(item);
    }
  }
  app.data.prefs.lastFolderId = lastFolderId;
  app.ui.folder = folder.id;
}

function run(app, folder, target) {
  const items = contents(app, folder);
  const last = app.data.prefs.lastFolderId;
  const text = !items.total ? `Deleted “${folder.name}”.`
    : target ? `Deleted “${folder.name}”. ${items.text} moved to ${target.name}.`
      : `Deleted “${folder.name}” and its ${items.text}.`;
  return undoable(app, { text }, () => apply(app, folder, target, items), () => restore(app, folder, items, last));
}

export function deleteFolder(app, folder) {
  const items = contents(app, folder);
  if (!items.total) return run(app, folder, null);

  const others = app.data.folders.filter((f) => f !== folder);
  const preferred = others.find((f) => f.id === app.data.prefs.lastFolderId) || others[0];
  const close = () => { scrim.remove(); app.refresh(); };
  const radio = (value, checked, label, extra) => h('label', { class: `choice ${checked ? 'on' : ''}` },
    h('input', { type: 'radio', name: 'folder-items', value, checked, onChange: () => scrim.querySelectorAll('.choice').forEach((c) => c.classList.toggle('on', c.contains(scrim.querySelector('input:checked')))) }),
    h('span', { class: 'grow' }, label), extra);
  const pick = others.length ? h('select', { class: 'select small-select', 'aria-label': 'Folder to move them to' },
    others.map((f) => h('option', { value: f.id, selected: f === preferred }, f.name))) : null;
  pick?.addEventListener('change', () => { scrim.querySelector('input[value=move]').checked = true; scrim.querySelector('input[value=move]').dispatchEvent(new Event('change')); });

  const scrim = h('div', { class: 'scrim' },
    h('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'delete-folder-title' },
      h('h2', { id: 'delete-folder-title' }, `Delete the folder “${folder.name}”?`),
      h('p', null, others.length ? `It has ${items.text}. What should happen to them?` : `It has ${items.text}, and it's your only folder, so they'll be deleted too.`),
      others.length && h('div', { class: 'choices', role: 'radiogroup', 'aria-label': `What happens to the ${items.text}` },
        radio('move', true, 'Move them to', pick),
        radio('delete', false, 'Delete them too')),
      h('p', { class: 'hint' }, 'You can undo this straight after.'),
      h('div', { class: 'dialog-actions' },
        h('button', { type: 'button', class: 'btn', onClick: close }, 'Cancel'),
        h('button', {
          type: 'button', class: 'btn danger',
          onClick: () => {
            scrim.remove();
            const move = others.length && scrim.querySelector('input:checked').value === 'move';
            run(app, folder, move ? others.find((f) => f.id === pick.value) : null);
          }
        }, 'Delete folder')
      )
    )
  );
  scrim.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  document.body.append(scrim);
  scrim.querySelector('.btn.danger').focus();
}

export function folderMenu(app, folder, { onRename, trigger }) {
  const menu = h('div', { class: 'menu folder-menu', role: 'menu', 'aria-label': `Actions for folder ${folder.name}` });
  const close = () => { menu.remove(); trigger.setAttribute('aria-expanded', 'false'); };
  const item = (ic, label, run, danger) => h('button', { type: 'button', role: 'menuitem', class: danger ? 'danger' : '', onClick: () => { close(); run(); } }, icon(ic, 16), label);
  menu.append(item('pencil', 'Rename folder', onRename), h('hr'), item('trash', 'Delete folder', () => deleteFolder(app, folder), true));
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); trigger.focus(); } });
  setTimeout(() => document.addEventListener('click', function off(e) {
    if (menu.contains(e.target) || e.target === trigger) return;
    close();
    document.removeEventListener('click', off);
  }));
  trigger.setAttribute('aria-expanded', 'true');
  return menu;
}

export function moreButton(folder) {
  return h('button', { type: 'button', class: 'icon-btn small folder-more', 'aria-label': `Actions for folder ${folder.name}`, 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, icon('more', 16));
}

// Popup: the line under the folder chips, with the folder's name, counts and ⋯.
export function folderHead(app, folderId) {
  const folder = app.data.folders.find((f) => f.id === folderId);
  if (!folder) return null;
  const items = contents(app, folder);
  const label = h('span', { class: 'grow clip' });
  const fill = () => label.replaceChildren(h('span', { class: 'ellipsis block' }, h('strong', null, folder.name), ' · ',
    folder.tabs
      ? `${new Date(folder.tabs.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} · ${items.bookmarks.length} of ${folder.tabs.total} tabs`
      : items.text || 'Empty'));
  fill();
  const more = moreButton(folder);
  const line = h('div', { class: 'session-head folder-head' },
    label,
    folder.tabs && items.bookmarks.length > 0 && h('button', { type: 'button', class: 'btn small', onClick: () => openAll(app, folder.id) }, icon('open', 14), `Open all ${items.bookmarks.length}`),
    more);
  more.addEventListener('click', () => {
    if (line.querySelector('.folder-menu')) return;
    line.append(folderMenu(app, folder, { trigger: more, onRename: () => renameIn(app, folder, label, () => app.refresh()) }));
    line.querySelector('.folder-menu button').focus();
  });
  return line;
}
