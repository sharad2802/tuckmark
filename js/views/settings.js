import * as vault from '../vault.js';
import * as session from '../session.js';
import { h, icon, header, field, passwordInput, segmented, toggleSwitch, download, applyTheme, showError } from '../ui.js';
import { similar } from '../crypto.js';
import { LINKS } from '../config.js';
import { MARKS } from './library.js';
import { meter, checkNewPassphrase } from './setup.js';

const section = (title, ...children) => h('section', { class: 'section' },
  h('h3', { class: 'section-title' }, title),
  h('div', { class: 'card' }, children)
);

const item = (...children) => h('div', { class: 'item' }, children);

const text = (title, sub) => h('div', { class: 'grow' }, h('div', null, title), sub && h('small', { class: 'muted block' }, sub));

const navItem = (title, sub, onClick, badge) => h('button', { type: 'button', class: 'item nav', onClick },
  text(title, sub),
  badge && h('span', { class: 'pill' }, badge),
  h('span', { class: 'muted chevron' }, '›')
);

function newCodeItem(app) {
  let armed = false;
  const el = navItem('Get a new recovery code', 'Your old code stops working', async () => {
    if (!armed) {
      armed = true;
      el.querySelector('small').textContent = 'Click again to replace your current code';
      return;
    }
    const code = await vault.newRecoveryCode(app.ctx, app.data);
    app.go('recovery', { code, from: 'settings' });
  });
  return el;
}

const SYNC_TEXT = {
  ok: 'Encrypted copy in your Google account',
  full: 'Your vault is too big for Chrome sync. Export backups instead.',
  error: "Couldn't sync. It will try again on the next change.",
  pending: 'Merging changes from another computer on your next save.',
  off: 'Only on this device'
};

export function settings(app) {
  const s = app.settings;
  const prefs = app.data.prefs;
  const real = app.data.kind === 'real';
  const syncNote = h('small', { class: 'muted block' }, s.sync ? SYNC_TEXT.ok : SYNC_TEXT.off);
  vault.syncState().then((state) => { if (s.sync) syncNote.textContent = SYNC_TEXT[state] || SYNC_TEXT.ok; });

  const tabsAccess = h('div');
  const paintTabs = async () => {
    const granted = await chrome.permissions.contains({ permissions: ['tabs'] }).catch(() => false);
    tabsAccess.replaceChildren(item(
      text('Read open tabs', granted ? 'Allowed. Save all tabs reads titles and addresses only when you press Save' : 'Not allowed. Chrome asks the first time you press Save all'),
      granted && h('button', { type: 'button', class: 'btn small', onClick: async () => { await chrome.permissions.remove({ permissions: ['tabs'] }).catch(() => {}); paintTabs(); } }, 'Remove access')
    ));
  };
  paintTabs();

  const incognitoHint = h('div');
  chrome.extension.isAllowedIncognitoAccess().then((allowed) => {
    if (allowed) return;
    incognitoHint.replaceChildren(item(
      text('Incognito is off for this extension', 'Needed to open links in incognito'),
      h('button', { type: 'button', class: 'btn small', onClick: () => chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` }) }, 'Turn on')
    ));
  });

  const update = async (patch) => {
    app.settings = await vault.setSettings(patch);
    app.refresh();
  };

  const autoLock = h('select', { class: 'select', id: 'auto-lock' },
    [[5, '5 minutes'], [15, '15 minutes'], [30, '30 minutes'], [60, '1 hour'], [0, 'When Chrome closes']]
      .map(([v, label]) => h('option', { value: v, selected: s.autoLock === v }, label))
  );
  autoLock.addEventListener('change', async () => {
    await update({ autoLock: Number(autoLock.value) });
    await session.touch();
  });

  let confirmWipe = false;
  const wipeBtn = h('button', { type: 'button', class: 'btn danger-text', onClick: async () => {
    if (!confirmWipe) {
      confirmWipe = true;
      wipeBtn.textContent = 'Click again to delete everything';
      return;
    }
    await vault.wipe();
    app.ctx = null;
    app.data = null;
    app.settings = await vault.getSettings();
    app.go('setup');
  } }, 'Delete vault');

  const marks = h('div', { class: 'marks', role: 'radiogroup', 'aria-label': 'Private mark colour' },
    [...Object.entries(MARKS), ['none', null]].map(([name, color]) => h('button', {
      type: 'button',
      role: 'radio',
      'aria-checked': String(prefs.mark === name),
      'aria-label': name === 'none' ? 'No mark' : name,
      class: `mark-pick ${prefs.mark === name ? 'on' : ''} ${color ? '' : 'none'}`,
      style: color ? `background:${color}` : null,
      onClick: async () => { prefs.mark = name; await app.persist(); app.refresh(); }
    }))
  );

  const support = [
    LINKS.coffee && h('a', { class: 'btn coffee', href: LINKS.coffee, target: '_blank', rel: 'noopener' }, icon('coffee', 17), 'Buy me a coffee'),
    h('div', { class: 'split' },
      LINKS.sponsors && h('a', { class: 'btn small', href: LINKS.sponsors, target: '_blank', rel: 'noopener' }, 'GitHub Sponsors'),
      h('a', { class: 'btn small', href: LINKS.store || LINKS.repo, target: '_blank', rel: 'noopener' }, LINKS.store ? 'Rate the extension' : 'Star on GitHub')
    )
  ];

  return h('div', { class: 'page settings-page' },
    header('Settings', !app.full && (() => app.go('library'))),
    h('div', { class: 'body scroll' },
      section('Appearance', h('div', { class: 'item' },
        segmented('Theme', [
          { value: 'system', label: 'System' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' }
        ], s.theme, async (theme) => { applyTheme(theme); await update({ theme }); })
      )),
      section('Opening links',
        item(text('Remember Normal / Incognito', 'Keeps your last choice next time'),
          toggleSwitch('Remember open mode', prefs.rememberMode, async (on) => {
            prefs.rememberMode = on;
            prefs.openMode = on ? app.mode : 'normal';
            await app.persist();
            app.refresh();
          })),
        incognitoHint
      ),
      section('Fullscreen',
        item(text('Show page images', 'Loads page images and site icons from each website. Turn off to keep Tuckmark fully offline'),
          toggleSwitch('Show page images', s.previews, (on) => update({ previews: on })))
      ),
      section('Open tabs',
        tabsAccess,
        item(text('Save tabs bar in fullscreen', 'Offers to save another window’s tabs, above your bookmarks'),
          toggleSwitch('Save tabs bar in fullscreen', s.tabStrip !== false, (on) => update({ tabStrip: on })))
      ),
      section('Security',
        item(h('label', { class: 'grow', for: 'auto-lock' }, 'Auto-lock after'), autoLock),
        navItem('Change passphrase', null, () => app.go('changePassphrase')),
        newCodeItem(app)
      ),
      section('Decoy',
        navItem('Decoy passphrase', 'A second passphrase that opens a harmless vault', () => app.go('decoy'), real && app.data.decoy ? 'On' : 'Off'),
        h('div', { class: 'item column' },
          text(h('span', null, 'Private mark ', h('small', { class: 'muted' }, '· optional')), 'A dot on the lock icon, only in your real vault'),
          marks
        )
      ),
      section('Backup and sync',
        item(h('div', { class: 'grow' }, h('div', null, 'Sync with Chrome'), syncNote),
          toggleSwitch('Sync with Chrome', s.sync, (on) => update({ sync: on }))),
        h('div', { class: 'item split' },
          h('button', { type: 'button', class: 'btn small', onClick: async () => {
            download(`tuckmark-backup-${new Date().toISOString().slice(0, 10)}.vault`, await vault.exportBackup(), 'application/json');
            app.toast('Encrypted backup downloaded');
          } }, icon('download', 15), 'Export backup'),
          h('button', { type: 'button', class: 'btn small', onClick: () => (app.inTab ? app.go('restore') : app.openInTab('restore')) }, icon('upload', 15), 'Restore')
        ),
        h('small', { class: 'muted item-note' }, 'Bookmarks and notes go in one .vault file, encrypted with your passphrase.')
      ),
      section('Support this project',
        h('div', { class: 'item column' },
          h('div', { class: 'support-head' },
            h('span', { class: 'cup' }, icon('coffee', 20)),
            text('Free and open source', 'No ads, no tracking. Support keeps it going.')
          ),
          support
        )
      ),
      h('div', { class: 'danger-row' },
        wipeBtn,
        h('small', { class: 'muted' }, `Version ${chrome.runtime.getManifest().version}`)
      )
    )
  );
}

export function changePassphrase(app) {
  const current = passwordInput({ autofocus: true, autocomplete: 'current-password' });
  const next = passwordInput({ autocomplete: 'new-password' });
  const confirm = passwordInput({ autocomplete: 'new-password' });
  const error = h('p', { class: 'error', role: 'alert' });
  const submit = h('button', { class: 'btn primary', type: 'submit' }, 'Change passphrase');

  async function onSubmit(e) {
    e.preventDefault();
    error.textContent = checkNewPassphrase(next.input.value, confirm.input.value);
    if (error.textContent) return;
    submit.disabled = true;
    submit.textContent = 'Saving…';
    const result = await vault.changePassphrase(app.ctx, current.input.value, next.input.value, app.data);
    submit.disabled = false;
    submit.textContent = 'Change passphrase';
    if (result === 'wrong') error.textContent = "Your current passphrase isn't right.";
    else if (result === 'taken') error.textContent = 'Pick a different passphrase.';
    else {
      app.toast('Passphrase changed');
      app.go('settings');
    }
  }

  return h('form', { class: 'page', onSubmit },
    header('Change passphrase', () => app.go('settings')),
    h('div', { class: 'body padded' },
      field('Current passphrase', current.wrap),
      field('New passphrase', next.wrap, meter(next.input)),
      field('Confirm new passphrase', confirm.wrap),
      error,
      h('span', { class: 'grow' }),
      submit
    )
  );
}

export function decoy(app) {
  if (app.data.kind === 'real' && app.data.decoy) return decoyManage(app);

  const current = passwordInput({ autofocus: true, autocomplete: 'current-password' });
  const first = passwordInput({ autocomplete: 'off' });
  const second = passwordInput({ autocomplete: 'off' });
  const error = h('p', { class: 'error', role: 'alert' });
  const submit = h('button', { class: 'btn primary', type: 'submit' }, 'Turn on decoy');
  const checkMatch = h('li');
  const checkDiff = h('li');

  const check = (el, state, label) => {
    el.className = state;
    el.replaceChildren(icon({ ok: 'check', bad: 'warn' }[state] || 'dot', 14), label);
  };
  const refresh = () => {
    const a = first.input.value;
    const b = second.input.value;
    const real = current.input.value;
    check(checkMatch, !a || !b ? '' : a === b ? 'ok' : 'bad', 'Passphrases match');
    check(checkDiff, a.length < 8 || !real ? '' : similar(a, real) ? 'bad' : 'ok', 'Clearly different from your real passphrase');
  };
  [current, first, second].forEach((p) => p.input.addEventListener('input', refresh));
  refresh();

  async function onSubmit(e) {
    e.preventDefault();
    const a = first.input.value;
    if (a.length < 8) return showError(error, 'Use at least 8 characters.');
    if (a !== second.input.value) return showError(error, "The decoy passphrases don't match.");
    submit.disabled = true;
    submit.textContent = 'Setting up…';
    const result = await vault.enableDecoy(app.ctx, app.data, current.input.value, a);
    submit.disabled = false;
    submit.textContent = 'Turn on decoy';
    const messages = {
      wrong: "Your current passphrase isn't right.",
      similar: 'Pick a decoy passphrase that’s clearly different from your real one.',
      unavailable: "Couldn't turn on the decoy. Try again later."
    };
    if (result !== 'ok') return showError(error, messages[result]);
    app.toast('Decoy is on');
    app.go('decoy');
  }

  return h('form', { class: 'page', onSubmit },
    header('Decoy passphrase', () => app.go('settings')),
    h('div', { class: 'body padded scroll' },
      h('p', { class: 'muted' }, 'Give this passphrase if someone makes you unlock. It opens a separate, harmless vault with no warning. Any other wrong passphrase still shows an error.'),
      field('Your real passphrase', current.wrap),
      field('Decoy passphrase', first.wrap),
      field('Type it again', second.wrap),
      h('ul', { class: 'checks' }, checkMatch, checkDiff),
      h('small', { class: 'muted' }, 'The decoy starts with a few recipe and travel bookmarks and two notes. You can edit them after.'),
      error
    ),
    h('div', { class: 'actions' },
      submit,
      h('small', { class: 'muted center-text' }, 'Both vaults look the same from outside.')
    )
  );
}

function decoyManage(app) {
  let confirmOff = false;
  const offBtn = h('button', { type: 'button', class: 'btn danger-text', onClick: async () => {
    if (!confirmOff) {
      confirmOff = true;
      offBtn.textContent = 'Click again to turn off';
      return;
    }
    await vault.disableDecoy(app.ctx, app.data);
    app.toast('Decoy is off');
    app.go('settings');
  } }, 'Turn off decoy');

  return h('div', { class: 'page' },
    header('Decoy passphrase', () => app.go('settings')),
    h('div', { class: 'body padded' },
      h('div', { class: 'status-card' }, icon('shield', 20), text('Decoy is on', 'Your decoy passphrase opens a separate vault.')),
      h('p', { class: 'muted' }, 'To change what the decoy shows, open it here. Lock the vault when you’re done to get back to your real one.'),
      h('button', { type: 'button', class: 'btn', onClick: async () => {
        const opened = await vault.loadDecoy(app.ctx, app.data);
        await session.start(opened.ctx);
        app.enter(opened.ctx, opened.data);
        app.toast('You’re in the decoy vault. Lock to return.');
      } }, 'Edit decoy bookmarks and notes'),
      h('span', { class: 'grow' }),
      offBtn
    )
  );
}

export function restore(app) {
  const file = h('input', { type: 'file', accept: '.vault,application/json', class: 'sr-only' });
  const fileName = h('span', { class: 'muted ellipsis' }, 'No file chosen');
  file.addEventListener('change', () => { fileName.textContent = file.files[0]?.name || 'No file chosen'; });
  const picker = h('div', { class: 'file-pick' },
    h('button', { type: 'button', class: 'btn small', onClick: () => file.click() }, icon('upload', 16), 'Choose file'), fileName, file);
  const pass = passwordInput({ autocomplete: 'off' });
  const error = h('p', { class: 'error', role: 'alert' });
  const submit = h('button', { class: 'btn primary', type: 'submit' }, 'Restore');
  const mode = { value: 'merge' };
  const choice = h('div', { class: 'options' });

  const drawChoice = () => choice.replaceChildren(
    ...[
      ['merge', 'Merge with my vault', 'Adds missing bookmarks and notes, keeps yours'],
      ['replace', 'Replace my vault', 'Current bookmarks and notes are removed']
    ].map(([value, title, sub]) => h('button', {
      type: 'button', role: 'radio', 'aria-checked': String(mode.value === value),
      class: `option tall ${mode.value === value ? 'on' : ''}`,
      onClick: () => { mode.value = value; drawChoice(); }
    }, text(title, sub), h('span', { class: 'radio-dot' }, icon('check', 12))))
  );
  drawChoice();

  async function onSubmit(e) {
    e.preventDefault();
    const picked = file.files[0];
    if (!picked) return showError(error, 'Choose a .vault backup file.');
    submit.disabled = true;
    submit.textContent = 'Decrypting…';
    const result = await vault.readBackup(await picked.text(), pass.input.value);
    submit.disabled = false;
    submit.textContent = 'Restore';
    if (result.error === 'file') return showError(error, "That file isn't a Tuckmark backup.");
    if (result.error) return showError(error, "That passphrase doesn't open this backup.");

    const incoming = result.data;
    if (mode.value === 'merge') {
      vault.merge(app.data, incoming);
    } else {
      for (const kind of ['folders', 'bookmarks', 'notes']) {
        const keep = new Set(incoming[kind].map((x) => x.id));
        for (const x of app.data[kind]) if (!keep.has(x.id)) vault.remove(app.data, kind, x.id);
      }
      app.data.folders = incoming.folders;
      app.data.bookmarks = incoming.bookmarks.filter((b) => vault.isWebUrl(b.url));
      app.data.notes = incoming.notes;
    }
    await app.persist();
    app.toast('Backup restored');
    app.go('library');
  }

  return h('form', { class: 'page', onSubmit },
    header('Restore backup', () => app.go('settings')),
    h('div', { class: 'body padded scroll' },
      field('Backup file', picker),
      field('Backup passphrase', pass.wrap, h('small', { class: 'muted' }, 'The passphrase you had when this backup was made.')),
      h('small', { class: 'muted' }, 'When restoring'),
      choice,
      error
    ),
    h('div', { class: 'actions' },
      submit,
      h('small', { class: 'muted center-text' }, 'Decrypted on this device. Nothing is uploaded.')
    )
  );
}
