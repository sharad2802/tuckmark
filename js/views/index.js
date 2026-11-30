import { setup, recovery } from './setup.js';
import { unlock, recover, resetPassphrase } from './unlock.js';
import { library } from './library.js';
import { full } from './full.js';
import { save } from './save.js';
import { notes, noteEdit } from './notes.js';
import { settings, changePassphrase, decoy, restore } from './settings.js';

export default {
  setup, recovery, unlock, recover, resetPassphrase, library, full, save, notes, noteEdit,
  settings, changePassphrase, decoy, restore,
  loading: () => document.createElement('div')
};
