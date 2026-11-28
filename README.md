# Tuckmark – secure, private bookmarks and notes

Tuckmark is a Chrome extension that keeps bookmarks and notes encrypted behind a passphrase. Open links in a normal tab or an incognito window, sort everything into folders, and back it all up as one encrypted file.

No accounts, no servers, no tracking. Everything is encrypted on your device before it is stored.

## Features

- **Passphrase lock** with AES-256-GCM encryption and a 20-character recovery code
- **Bookmarks in folders.** Saving a page asks which folder to use, or lets you create a new one
- **Encrypted notes**, grouped by the same folders
- **Normal / Incognito switch.** Inside an incognito window, links stay in that window and visits aren't recorded
- **Decoy passphrase** (optional). A second passphrase opens a separate, harmless vault
- **Private mark.** A coloured dot that only your real vault shows
- **Chrome sync** of the encrypted vault, plus encrypted `.vault` backups you can restore
- **Auto-lock** after a period of inactivity, and locking when Chrome closes
- **Day and night mode**, following your system or set by hand
- Right-click any page and choose **Save to Tuckmark**. Open the popup with <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Y</kbd>

## Install (developer mode)

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose this folder.
4. To use incognito, open the extension's **Details** and turn on **Allow in Incognito**.

Requires Chrome 127 or later.

## How it works

See [SECURITY.md](SECURITY.md) for the full design. In short:

- A random 256-bit master key encrypts the vault. Your passphrase never encrypts data directly. It unlocks the master key through PBKDF2-SHA256 with 600,000 iterations.
- The recovery code unlocks the same master key through its own key slot.
- Storage always holds two equal-sized slots. Without a decoy, the second slot is random data, so the stored vault never shows whether a decoy exists.

## Development

There is no build step. The extension is plain JavaScript modules.

```sh
npm test   # runs the vault and crypto tests with Node's built-in test runner
```

```
manifest.json      Manifest V3
background.js      Context menu, auto-lock alarm
popup.html         The whole UI (also opens in a tab for restoring backups)
js/crypto.js       Key derivation, wrapping, padded encryption, recovery codes
js/vault.js        Storage, slots, decoy, backups, sync, lockout
js/session.js      Unlocked key held in chrome.storage.session
js/views/          Screens
css/popup.css      Day and night themes
tests/             Node tests with a mocked chrome.storage
```

## Support

The project is free and open source. If it's useful to you, you can support it from the extension's Settings page.

## License

MIT
