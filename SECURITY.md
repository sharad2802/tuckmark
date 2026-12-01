# Security design

## What it protects against

- Someone using your computer or Chrome profile who doesn't know your passphrase
- Someone who copies the extension's stored data, or your synced Chrome data
- Someone who forces you to unlock, if you've set up a decoy passphrase

## What it doesn't protect against

- Malware or a malicious extension running in your browser while the vault is unlocked
- A weak passphrase. PBKDF2 slows guessing down but can't save a short or common one
- Anyone who knows the app well enough to expect a decoy. The decoy hides *which* vault is real, not that the feature exists

## Keys

| Item | How it is made |
| --- | --- |
| Master key | Random AES-256-GCM key per vault |
| Passphrase key | PBKDF2-SHA256, 600,000 iterations, 16-byte random salt |
| Recovery key | Same derivation from a 20-character code (100 bits, Crockford-style alphabet) |
| Data encryption | AES-256-GCM, fresh 12-byte IV on every save |

The master key is wrapped (AES-GCM key wrap) by the passphrase key and, separately, by the recovery key. Checking a passphrase means trying to unwrap: a wrong passphrase fails the GCM tag. No passphrase or hash is stored.

## Slots and the decoy

The stored record always has two slots, each with a salt, a wrapped key and an encrypted box.

- Without a decoy, the second slot holds a random key wrapped by a random key, and random bytes of the same size as the real box.
- With a decoy, the second slot is a real vault with its own master key, wrapped by the decoy passphrase.
- Before encryption, data is compressed (deflate) and padded to the next size step: 4, 6, 8, 12, 16, 24, 32 KB and so on, each 1.5 or 1.33 times the last, so padding is never more than half. Both boxes are padded to the same size. The real vault sets that size on every save, so it shrinks after deletions; a decoy session keeps the size it finds. Boxes saved before 1.8 were not compressed: the top bit of the stored length tells the two apart, and older boxes open as before.
- Unlocking always derives a key for both slots, so a decoy and a real unlock take the same time.
- The real vault keeps a copy of the decoy key, so it can keep the decoy's size in step and let you edit the decoy.
- The recovery code only ever unlocks the real vault.
- The slot position (first or second) is chosen at random when the vault is created.

## Unlocked state

After unlocking, the raw master key is held in `chrome.storage.session`. That storage lives in memory, is only readable by the extension's own pages, and is cleared when Chrome closes. Auto-lock clears it after the chosen idle time, checked when the popup opens and every minute in the background.

## Failed attempts

Five wrong passphrases in a row start a 5-minute wait, doubling with each further round of five. This only slows guessing in the UI. The real protection is the key derivation, because anyone with a copy of the data can skip the counter.

## Sync and backups

- Chrome sync stores the same encrypted record, split into 7 KB parts. Chrome sync allows about 100 KB, so very large vaults stop syncing and the settings page says so.
- When two devices disagree, the most recently saved record wins.
- `.vault` backup files contain the same encrypted record. Restoring asks for the passphrase that was in use when the backup was made.

## Recovery code sharing

The Gmail and Google Keep buttons copy the code to the clipboard and open the app. They never put the code in a URL, so it doesn't end up in browser history. The screen warns that any copy kept in email or notes can be read by anyone who gets into that account.

## Reporting a problem

Please open a GitHub issue without details for anything security-related, and ask for a private contact.
