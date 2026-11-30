import * as vault from '../vault.js';
import * as session from '../session.js';
import { strength } from '../crypto.js';
import { h, icon, field, passwordInput, download } from '../ui.js';

export function steps(current) {
  return h('div', { class: 'steps' },
    h('span', { class: 'on' }),
    h('span', { class: current === 2 ? 'on' : '' }),
    h('small', null, `Step ${current} of 2`)
  );
}

export function meter(input) {
  const bars = [0, 1, 2, 3].map(() => h('span'));
  const label = h('small', { class: 'meter-label' }, ' ');
  const update = () => {
    const s = strength(input.value);
    bars.forEach((b, i) => b.classList.toggle('on', input.value && i < s.score));
    label.textContent = input.value ? `${s.label}${s.words > 1 ? ` · ${s.words} words` : ''}` : 'Four random words work well';
    label.classList.toggle('good', s.score >= 3);
  };
  input.addEventListener('input', update);
  update();
  return h('div', { class: 'meter' }, h('div', { class: 'meter-bars' }, bars), label);
}

export function checkNewPassphrase(value, confirm) {
  if (value.length < 10 || strength(value).score < 2) return 'Use at least 10 characters. Four random words work well.';
  if (value !== confirm) return "The passphrases don't match.";
  return '';
}

export function setup(app) {
  const pass = passwordInput({ autofocus: true, autocomplete: 'new-password' });
  const confirm = passwordInput({ autocomplete: 'new-password' });
  const error = h('p', { class: 'error', role: 'alert' });
  const submit = h('button', { class: 'btn primary', type: 'submit' }, 'Continue');
  const sync = h('input', { type: 'checkbox', id: 'sync' });

  async function onSubmit(e) {
    e.preventDefault();
    error.textContent = checkNewPassphrase(pass.input.value, confirm.input.value);
    if (error.textContent) return;
    submit.disabled = true;
    submit.textContent = 'Creating your vault…';
    const { code, ctx, data } = await vault.create(pass.input.value, { sync: sync.checked });
    app.settings = await vault.getSettings();
    await session.start(ctx);
    app.ctx = ctx;
    app.data = data;
    app.go('recovery', { code, from: 'setup' });
  }

  return h('form', { class: 'page padded', onSubmit },
    steps(1),
    h('div', { class: 'intro' },
      h('h2', null, 'Create your vault'),
      h('p', { class: 'muted' }, "Your passphrase encrypts every bookmark and note. Nobody can see it or reset it, so pick one you'll remember.")
    ),
    field('Passphrase', pass.wrap, meter(pass.input)),
    field('Confirm passphrase', confirm.wrap),
    h('label', { class: 'check boxed' }, sync,
      h('span', null,
        h('span', { class: 'block' }, 'Keep an encrypted copy in Chrome sync'),
        h('small', { class: 'muted block' }, 'Restores your vault on another computer. Off keeps it on this device only. You can change it later')
      )
    ),
    error,
    h('span', { class: 'grow' }),
    submit
  );
}

export function recovery(app) {
  const { code, from } = app.params;
  const saved = h('input', { type: 'checkbox', id: 'saved' });
  const error = h('p', { class: 'error', role: 'alert' });
  const text = `Tuckmark recovery code\n\n${code}\n\nUse this if you forget your passphrase. Keep it somewhere safe and offline.\n`;

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    app.toast('Recovery code copied');
  };

  const targets = [
    { label: 'Copy', icon: 'copy', run: copy },
    { label: 'Download', icon: 'download', run: () => download('tuckmark-recovery-code.txt', text) },
    {
      label: 'Print',
      icon: 'printer',
      run: async () => {
        await chrome.storage.session.set({ printCode: code });
        chrome.tabs.create({ url: chrome.runtime.getURL('print.html') });
      }
    },
    {
      label: 'Gmail',
      icon: 'mail',
      run: async () => {
        await navigator.clipboard.writeText(text);
        app.toast('Copied. Paste it into the email.');
        chrome.tabs.create({ url: 'https://mail.google.com/mail/?view=cm&fs=1&su=Tuckmark%20recovery%20code' });
      }
    },
    {
      label: 'Google Keep',
      icon: 'note',
      run: async () => {
        await navigator.clipboard.writeText(text);
        app.toast('Copied. Paste it into a new note.');
        chrome.tabs.create({ url: 'https://keep.google.com/' });
      }
    },
    navigator.share && {
      label: 'More apps',
      icon: 'share',
      run: () => navigator.share({ title: 'Tuckmark recovery code', text }).catch(() => {})
    }
  ].filter(Boolean);

  function finish(e) {
    e.preventDefault();
    if (!saved.checked) {
      error.textContent = 'Save the code first, then tick the box.';
      e.currentTarget.scrollTop = e.currentTarget.scrollHeight;
      return;
    }
    if (from === 'settings') app.go('settings');
    else app.enter(app.ctx, app.data);
  }

  return h('form', { class: 'page padded tight', onSubmit: finish },
    from === 'setup' ? steps(2) : null,
    h('div', { class: 'intro' },
      h('h2', null, from === 'setup' ? 'Save your recovery code' : 'Your new recovery code'),
      h('p', { class: 'muted' }, 'If you forget your passphrase, this code is the only way back in.',
        from === 'settings' ? ' Your old code no longer works.' : '')
    ),
    h('div', { class: 'code' },
      h('div', { class: 'slip-head' },
        h('span', null, icon('key', 14), 'Recovery code'),
        h('span', null, `Tuckmark · ${new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}`)
      ),
      h('div', { class: 'slip-code' }, code),
      h('div', { class: 'slip-foot' }, 'Keep it offline, away from your passphrase')
    ),
    h('small', { class: 'muted' }, 'Save it to'),
    h('div', { class: 'targets' },
      targets.map((t) => h('button', { type: 'button', class: 'target', onClick: t.run }, icon(t.icon, 18), t.label))
    ),
    h('div', { class: 'warn' }, icon('warn', 16),
      h('span', null, 'Email and notes apps keep a readable copy. Paper or a password manager is safest.')
    ),
    h('label', { class: 'check' }, saved, "I've saved my recovery code"),
    error,
    h('span', { class: 'grow' }),
    h('button', { class: 'btn primary sticky-submit', type: 'submit' }, from === 'settings' ? 'Done' : 'Open my vault')
  );
}
