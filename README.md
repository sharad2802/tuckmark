<p align="center">
  <img src="icons/128.png?v=2" width="96" height="96" alt="Tuckmark icon">
</p>

<h1 align="center">Tuckmark</h1>

<p align="center">
  <b>Secure, private bookmarks and notes for Chrome.</b><br>
  Tuckmark is a free, source-available Chrome extension that hides your bookmarks and notes behind a passphrase and encrypts them on your device. Open links in a normal tab or incognito, sort them into folders, keep a decoy passphrase for when someone makes you unlock, and back everything up as one encrypted file.
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/tuckmark-%E2%80%93-secure-private/jcpjpajjgokifnnldknnpngandimcaji"><img alt="Chrome Web Store" src="https://img.shields.io/chrome-web-store/v/jcpjpajjgokifnnldknnpngandimcaji?color=272343&label=Chrome%20Web%20Store"></a>
  <a href="https://github.com/sharad2802/tuckmark/actions/workflows/test.yml"><img alt="Tests" src="https://github.com/sharad2802/tuckmark/actions/workflows/test.yml/badge.svg"></a>
  <a href="https://github.com/sharad2802/tuckmark/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/sharad2802/tuckmark?color=272343&label=release"></a>
  <img alt="Sustainable Use License" src="https://img.shields.io/badge/licence-Sustainable%20Use-272343">
</p>

> **New in 1.11: better page images.** **Get images** now finds video posters, player settings and lazy-loaded pictures, and can retry sites that show a browser check. [How it works](docs/guide.md#fullscreen-and-thumbnails)
>
> **New in 1.9: rename and delete folders,** with **Undo**. [How it works](docs/guide.md#rename-or-delete-a-folder)

<p align="center">
  <img src="docs/screenshots/hero.png" alt="Tuckmark library in day mode with one-click Save, the folder picker when saving a page, and the library in night mode with the Incognito switch on">
</p>

## Install

**[Add Tuckmark to Chrome](https://chromewebstore.google.com/detail/tuckmark-%E2%80%93-secure-private/jcpjpajjgokifnnldknnpngandimcaji)** from the Chrome Web Store, then pin it from the puzzle-piece menu. To open links in incognito, click **Details** on its card in `chrome://extensions` and turn on **Allow in Incognito**.

To install it by hand instead:

1. Download `tuckmark-<version>.zip` from the [latest release](https://github.com/sharad2802/tuckmark/releases/latest) and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the unzipped folder.
4. Pin Tuckmark from the puzzle-piece menu. To open links in incognito, click **Details** on its card and turn on **Allow in Incognito**.

Requires Chrome 127 or later. Works in Microsoft Edge, Brave and other Chromium browsers too.

Then click the Tuckmark icon, choose a passphrase, and save your recovery code. The [user guide](docs/guide.md) covers every feature.

## Why Tuckmark

Chrome's bookmarks are visible to anyone who opens your browser. Most "private bookmark" extensions lock them behind a 4-digit PIN, store them in plain text, or export backups anyone can read.

Tuckmark encrypts everything on your device with a real passphrase. There are no accounts, no servers and no analytics. The code is short, readable and open, so you can check every line.

A lock only helps until someone stands over you and says "open it". So Tuckmark has a **decoy passphrase**: type it instead of your real one and Tuckmark opens a second, ordinary-looking vault of recipes and travel links. Both vaults are stored at the same size, so nothing shows that a second one exists. See [Decoy passphrase](docs/guide.md#decoy-passphrase-optional) to set it up.

## How Tuckmark compares

| | Chrome bookmarks | Incognito window | Tuckmark |
| --- | --- | --- | --- |
| Hidden from others who use your browser | No | Nothing is kept | Yes, behind a passphrase |
| Encrypted on your device | No | Nothing is kept | Yes, AES-256-GCM |
| Still there after you close the window | Yes | No | Yes |
| Opens links without adding to history | No | Yes | Yes, with the Incognito switch |
| Decoy for when you're made to unlock | No | No | Yes |
| Encrypted notes | No | No | Yes |

## Features

| Feature | What it does |
| --- | --- |
| **Passphrase lock** | AES-256-GCM encryption, with your passphrase stretched by PBKDF2 (600,000 rounds) and never stored |
| **Decoy passphrase** | Opens a second, harmless vault if someone makes you unlock. A private mark shows only in your real one |
| **Recovery code** | A 20-character code that gets you back in if you forget your passphrase |
| **One-click save** | Save the page you're on, or right-click any page. **Save all** puts every open tab into a new folder |
| **Folders and order** | Folders you can rename or delete with **Undo**; sort by recent, name or your own drag-and-drop order |
| **Normal / Incognito switch** | Choose where links open. In incognito, visits aren't added to your history |
| **Fullscreen library** | Your whole library in its own window, as a list or as thumbnails with each page's image |
| **Encrypted notes** | Bulleted, numbered and check lists, links, and a Sans, Serif or Mono font per note |
| **Sync and backup** | Optional encrypted sync through your Google account, plus encrypted `.vault` backups |
| **Auto-lock** | Locks after 5 to 60 minutes of inactivity, and always when Chrome closes |
| **Keyboard first** | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Y</kbd> (<kbd>⌘</kbd>+<kbd>Shift</kbd>+<kbd>Y</kbd> on Mac) to open, type to search, <kbd>Enter</kbd> to open. Day and night themes |

## Screenshots

**Getting started:** create a passphrase and choose whether to sync, save your recovery code, unlock.

<img src="docs/screenshots/get-started.png" alt="Create passphrase screen with strength meter and the Chrome sync choice, the recovery code shown as a key slip with save options, and the lock screen">

**Fullscreen:** the whole library on one screen, as a list or as thumbnails.

<img src="docs/screenshots/fullscreen-v2.png" alt="Fullscreen library in thumbnail view, sorted by My order: a folder sidebar and a grid of bookmark cards with drag handles, each with the page's image or site icon, title, site, folder and last opened">

**Night mode**

<img src="docs/screenshots/night-mode.png" alt="Library, notes, save page and lock screen in night mode">

More screenshots are in the [user guide](docs/guide.md).

## FAQ

### How do I password-protect bookmarks in Chrome?
Chrome has no built-in way to lock bookmarks. Install Tuckmark, choose a passphrase, and save pages with its **Save** button or the right-click **Save to Tuckmark** item. They're stored encrypted, and nobody can see them without your passphrase. Your regular Chrome bookmarks aren't touched.

### Can I hide bookmarks from other people who use my computer?
Yes. Bookmarks saved in Tuckmark don't appear in Chrome's bookmark bar or bookmark manager. They're only visible inside Tuckmark after you unlock it, and the vault locks itself after a few minutes of inactivity and whenever Chrome closes.

### Can I open my bookmarks in incognito?
Yes. Set the switch at the top to **Incognito** and every link opens in an incognito window, so the visit isn't added to your history. Turn on **Allow in Incognito** for Tuckmark in `chrome://extensions` first. Inside an incognito window, links stay in that window.

### Can the developer or Google read my bookmarks?
No. Everything is encrypted on your device with a key only your passphrase or recovery code can unlock. Tuckmark has no server, account or analytics. If you turn on sync, Google stores only the encrypted vault, which it can't read.

### What happens if I forget my passphrase?
Use the 20-character recovery code you saved during setup: choose **Use recovery code** on the lock screen and set a new passphrase. Without the passphrase or the recovery code, nobody can open the vault, including the developer. There's no back door.

### Does Tuckmark sync between computers?
Yes, if you want it to. Turn on **Keep an encrypted copy in Chrome sync** during setup or in Settings, and the encrypted vault travels through your Google account to your other computers. Changes from two computers merge item by item. Leave it off to keep everything on one device.

### What is a decoy passphrase?
A second passphrase that opens a separate, harmless-looking vault of recipes and travel links. If someone forces you to unlock Tuckmark, type the decoy instead of your real passphrase. Both vaults are stored at the same size, so nothing shows that a second vault exists.

### Can Tuckmark import my existing Chrome bookmarks?
No. Tuckmark never reads your Chrome bookmarks or history. Save pages one at a time, or press **Save all** to put every open tab into a folder in one click. Encrypted `.vault` backups from another copy of Tuckmark can be restored or merged.

### Does it work in Edge, Brave or other browsers?
Yes. Tuckmark works in Chrome 127 or later and in other Chromium browsers such as Microsoft Edge and Brave. Load it unpacked from this repository, the same way as in Chrome.

### Is Tuckmark free?
Yes. Tuckmark is free, with no ads, no tracking and no paid tier. Its code is public under the Sustainable Use License, so you can read every line of it in this repository.

## How it keeps your data safe

- Everything is encrypted on your device with AES-256-GCM before it's stored. Your passphrase unlocks the key and is never stored.
- No account, no server, no analytics. Nothing is sent to the developer.
- Tuckmark never reads your Chrome bookmarks or history. Extra permissions are asked for only when you use the feature that needs them, and site access for page images is given back as soon as it's done.
- Stored vaults are padded to set sizes, and a decoy slot always exists, so the data gives away neither how much you've saved nor whether a decoy is set.
- While unlocked, the key lives only in memory and is cleared when Chrome closes.

Details: [how it works](docs/guide.md#how-it-keeps-your-data-safe), [security design](SECURITY.md) and [privacy policy](PRIVACY.md).

## More

- [Website](https://sharad2802.github.io/tuckmark/): what Tuckmark does, in one page
- [User guide](docs/guide.md): every feature, step by step
- [What's new](https://github.com/sharad2802/tuckmark/releases): release notes
- [Development and tests](docs/development.md): running the test suites and the project layout

## Support

Tuckmark is free, with no ads and no tracking. If it's useful to you, star the repo or support it from the extension's **Settings** page.

Found a bug or have an idea? [Open an issue](https://github.com/sharad2802/tuckmark/issues).

Made by [Sharad](https://github.com/sharad2802).

## Licence

[Sustainable Use License 1.0](LICENSE) © 2026 Sharad

You can use, change and share Tuckmark for personal and non-commercial purposes, free of charge. Selling it, or including it in a paid product, isn't allowed. The licence doesn't cover the Tuckmark name or logo.
