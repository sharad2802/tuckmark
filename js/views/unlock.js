import * as vault from '../vault.js';
import { h, icon, field, passwordInput, header, logoMark } from '../ui.js';
import { meter, checkNewPassphrase } from './setup.js';

function waitText(until) {
  const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  return `Too many tries. You can try again in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}, or use your recovery code now.`;
}

export function unlock(app) {
  const pass = passwordInput({ autofocus: true, autocomplete: 'current-password' });
  const message = h('p', { class: 'error', role: 'alert' });
  const submit = h('button', { class: 'btn primary', type: 'submit' }, 'Unlock');

  function hold(until) {
    pass.input.disabled = true;
    submit.disabled = true;
    const tick = () => {
      if (!message.isConnected) return;
      if (Date.now() >= until) {
        pass.input.disabled = false;
        submit.disabled = false;
        message.textContent = '';
        pass.input.focus();
        return;
      }
      message.textContent = waitText(until);
      setTimeout(tick, 1000);
    };
    tick();
  }

  vault.getTries().then((t) => t.until > Date.now() && hold(t.until));

  async function onSubmit(e) {
    e.preventDefault();
    if (!pass.input.value) return;
    submit.disabled = true;
    submit.textContent = 'Unlocking…';
    const result = await vault.unlock(pass.input.value);
    if (result) return app.begin(result);

    const tries = await vault.failTry();
    submit.textContent = 'Unlock';
    submit.disabled = false;
    pass.input.select();
    if (tries.until > Date.now()) hold(tries.until);
    else message.textContent = `That passphrase didn’t work.${tries.left <= 3 ? ` ${tries.left} ${tries.left === 1 ? 'try' : 'tries'} left before a 5-minute wait.` : ''}`;
  }

  return h('form', { class: 'page padded', onSubmit },
    h('div', { class: 'bar unlock-bar' },
      h('div', { class: 'logo' }, logoMark(18)),
      h('span', { class: 'bar-title' }, 'Tuckmark')
    ),
    h('span', { class: 'grow' }),
    h('div', { class: 'intro' },
      h('h2', null, 'Locked'),
      h('p', null, 'Enter your passphrase to open your bookmarks and notes')
    ),
    field('Passphrase', pass.wrap, message),
    submit,
    h('button', { type: 'button', class: 'link', onClick: () => app.go('recover') }, 'Use recovery code'),
    h('span', { class: 'grow' }),
    h('p', { class: 'foot-note' }, icon('shield', 14), 'Encrypted on this device')
  );
}

export function recover(app) {
  const input = h('input', { class: 'input mono', autofocus: true, autocomplete: 'off', spellcheck: false, placeholder: 'XXXXX-XXXXX-XXXXX-XXXXX' });
  const error = h('p', { class: 'error', role: 'alert' });
  const submit = h('button', { class: 'btn primary', type: 'submit' }, 'Continue');

  async function onSubmit(e) {
    e.preventDefault();
    submit.disabled = true;
    submit.textContent = 'Checking…';
    const result = await vault.unlockWithRecovery(input.value);
    if (!result) {
      submit.disabled = false;
      submit.textContent = 'Continue';
      error.textContent = "That code doesn't match this vault.";
      return;
    }
    app.go('resetPassphrase', result);
  }

  return h('form', { class: 'page', onSubmit },
    header('Use recovery code', () => app.go('unlock')),
    h('div', { class: 'body padded' },
      h('p', { class: 'muted' }, 'Enter the 20-character code you saved when you created your vault. Then choose a new passphrase.'),
      field('Recovery code', input, error),
      h('span', { class: 'grow' }),
      submit
    )
  );
}

export function resetPassphrase(app) {
  const { ctx, data } = app.params;
  const pass = passwordInput({ autofocus: true, autocomplete: 'new-password' });
  const confirm = passwordInput({ autocomplete: 'new-password' });
  const error = h('p', { class: 'error', role: 'alert' });
  const submit = h('button', { class: 'btn primary', type: 'submit' }, 'Save and unlock');

  async function onSubmit(e) {
    e.preventDefault();
    error.textContent = checkNewPassphrase(pass.input.value, confirm.input.value);
    if (error.textContent) return;
    submit.disabled = true;
    submit.textContent = 'Saving…';
    await vault.resetPassphrase(ctx, pass.input.value);
    app.begin({ ctx, data });
  }

  return h('form', { class: 'page', onSubmit },
    header('New passphrase', null),
    h('div', { class: 'body padded' },
      h('p', { class: 'muted' }, 'Your recovery code worked. Choose a new passphrase for this vault.'),
      field('New passphrase', pass.wrap, meter(pass.input)),
      field('Confirm passphrase', confirm.wrap),
      error,
      h('span', { class: 'grow' }),
      submit
    )
  );
}
