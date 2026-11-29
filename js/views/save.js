import { h, icon, header, field, showError, SAVE_FAILED } from '../ui.js';
import { uid } from '../defaults.js';
import * as vault from '../vault.js';

export function addFolder(app, name) {
  const clean = name.trim().slice(0, 40);
  const existing = app.data.folders.find((f) => f.name.toLowerCase() === clean.toLowerCase());
  if (existing) return existing;
  const folder = { id: uid(), name: clean, createdAt: Date.now() };
  app.data.folders.push(folder);
  return folder;
}

export function save(app) {
  const editing = app.params.id && app.data.bookmarks.find((b) => b.id === app.params.id);
  const prefs = app.data.prefs;
  const state = {
    picked: editing ? editing.folderId : app.data.folders.some((f) => f.id === prefs.lastFolderId) ? prefs.lastFolderId : app.data.folders[0]?.id,
    creating: app.data.folders.length === 0,
    newName: ''
  };

  const name = h('input', { class: 'input', value: editing ? editing.title : app.params.title || '', maxLength: 300, required: true });
  const url = h('input', { class: 'input', type: 'url', value: editing ? editing.url : app.params.url || '', required: true });
  const folders = h('div', { class: 'options', role: 'radiogroup', 'aria-labelledby': 'folder-label' });
  const error = h('p', { class: 'error', role: 'alert' });
  const submit = h('button', { class: 'btn primary', type: 'submit' });
  const draftId = uid();
  let confirmDelete = false;

  function draw() {
    const count = (id) => app.data.bookmarks.filter((b) => b.folderId === id).length;
    const options = app.data.folders.map((f) => {
      const on = !state.creating && f.id === state.picked;
      return h('button', {
        type: 'button',
        role: 'radio',
        'aria-checked': String(on),
        class: `option ${on ? 'on' : ''}`,
        onClick: () => { state.picked = f.id; state.creating = false; draw(); }
      },
        icon('folder', 17),
        h('span', { class: 'grow' }, f.name, ' ', h('span', { class: 'muted count' }, count(f.id))),
        f.id === prefs.lastFolderId && !editing && h('small', { class: 'muted' }, 'Last used'),
        h('span', { class: 'radio-dot' }, icon('check', 12))
      );
    });

    let creator;
    if (state.creating) {
      const input = h('input', {
        class: 'input', placeholder: 'Research', value: state.newName, maxLength: 40,
        onInput: (e) => { state.newName = e.target.value; label(); }
      });
      creator = h('div', { class: 'new-folder' },
        field('New folder name', input),
        app.data.folders.length > 0 && h('button', { type: 'button', class: 'link small', onClick: () => { state.creating = false; draw(); } }, 'Cancel')
      );
      queueMicrotask(() => input.focus());
    } else {
      creator = h('button', { type: 'button', class: 'option dashed', onClick: () => { state.creating = true; draw(); } }, icon('plus', 17), 'New folder');
    }
    folders.replaceChildren(...options, creator);
    label();
  }

  function label() {
    const n = state.newName.trim();
    const target = app.data.folders.find((f) => f.id === state.picked);
    submit.textContent = state.creating
      ? (n ? `Create “${n}” and ${editing ? 'move' : 'save'}` : 'Name the new folder')
      : `${editing ? 'Save in' : 'Save to'} ${target ? target.name : 'folder'}`;
  }

  async function onSubmit(e) {
    e.preventDefault();
    let link;
    try {
      link = new URL(url.value.trim());
      if (!/^https?:$/.test(link.protocol)) throw new Error();
    } catch {
      showError(error, 'Enter a full web address starting with https://');
      return;
    }
    let folderId = state.picked;
    if (state.creating) {
      if (!state.newName.trim()) {
        showError(error, 'Give the new folder a name.');
        return;
      }
      folderId = addFolder(app, state.newName).id;
    }
    const title = name.value.trim() || link.hostname;
    const target = editing || app.data.bookmarks.find((b) => b.id === draftId);
    if (target) {
      Object.assign(target, { title, url: link.href, folderId, updatedAt: Date.now() });
    } else {
      app.data.bookmarks.push({ id: draftId, title, url: link.href, folderId, createdAt: Date.now(), visits: 0 });
    }
    prefs.lastFolderId = folderId;
    try {
      await app.persist();
    } catch {
      showError(error, SAVE_FAILED);
      return;
    }
    app.toast(editing ? 'Bookmark updated' : 'Saved to your vault');
    app.go('library');
  }

  async function remove() {
    if (!confirmDelete) {
      confirmDelete = true;
      deleteBtn.textContent = 'Click again to delete';
      return;
    }
    vault.remove(app.data, 'bookmarks', editing.id);
    try {
      await app.persist();
    } catch {
      delete app.data.deleted[editing.id];
      app.data.bookmarks.push(editing);
      showError(error, SAVE_FAILED);
      return;
    }
    app.toast('Bookmark deleted');
    app.go('library');
  }

  const deleteBtn = editing && h('button', { type: 'button', class: 'btn danger-text', onClick: remove }, icon('trash', 15), 'Delete');
  draw();

  return h('form', { class: 'page', onSubmit },
    header(editing ? 'Edit bookmark' : 'Save page', () => app.go('library'), deleteBtn),
    h('div', { class: 'body padded scroll' },
      field('Name', name),
      field('Address', url),
      h('small', { class: 'muted', id: 'folder-label' }, editing ? 'Folder' : 'Save to folder'),
      folders,
      error
    ),
    h('div', { class: 'actions' },
      submit,
      h('small', { class: 'muted center-text' }, 'Encrypted before it’s stored')
    )
  );
}
