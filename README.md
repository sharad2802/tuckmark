<p align="center">
  <img src="icons/128.png?v=2" width="96" height="96" alt="Tuckmark icon">
</p>

<h1 align="center">Tuckmark</h1>

<p align="center">
  <b>Secure, private bookmarks and notes for Chrome.</b><br>
  Tuckmark is a free, source-available Chrome extension that hides your bookmarks and notes behind a passphrase and encrypts them on your device. Open links in a normal tab or incognito, sort them into folders, keep a decoy passphrase for when someone makes you unlock, and back everything up as one encrypted file.
</p>

<p align="center">
  <a href="https://github.com/sharad2802/tuckmark/actions/workflows/test.yml"><img alt="Tests" src="https://github.com/sharad2802/tuckmark/actions/workflows/test.yml/badge.svg"></a>
  <img alt="Manifest V3" src="https://img.shields.io/badge/Chrome-Manifest%20V3-272343">
  <img alt="AES-256-GCM" src="https://img.shields.io/badge/encryption-AES--256--GCM-272343">
  <img alt="No tracking" src="https://img.shields.io/badge/tracking-none-272343">
  <img alt="Sustainable Use License" src="https://img.shields.io/badge/licence-Sustainable%20Use-272343">
</p>

> **New in 1.11: better page images.** **Get images** now finds video posters, player settings and lazy-loaded pictures, and can retry sites that show a browser check. [How it works](#fullscreen-and-thumbnails)
>
> **New in 1.9: rename and delete folders,** with **Undo**. [How it works](#rename-or-delete-a-folder)

<p align="center">
  <img src="docs/screenshots/hero.png" alt="Tuckmark library in day mode with one-click Save, the folder picker when saving a page, and the library in night mode with the Incognito switch on">
</p>

---

## Why Tuckmark

Chrome's bookmarks are visible to anyone who opens your browser. Most "private bookmark" extensions lock them behind a 4-digit PIN, store them in plain text, or export backups anyone can read.

Tuckmark encrypts everything on your device with a real passphrase. There are no accounts, no servers and no analytics. The code is short, readable and open, so you can check every line.

A lock only helps until someone stands over you and says "open it". So Tuckmark has a **decoy passphrase**: type it instead of your real one and Tuckmark opens a second, ordinary-looking vault of recipes and travel links. Both vaults are stored at the same size, so nothing shows that a second one exists. See [Decoy passphrase](#decoy-passphrase-optional) to set it up.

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
| **Passphrase lock** | AES-256-GCM encryption. Your passphrase is stretched with PBKDF2 (600,000 rounds) and never stored |
| **Decoy passphrase** | For when someone makes you unlock. A second passphrase opens a separate, harmless vault you can fill yourself. Both vaults are the same size, a mistyped passphrase never opens the decoy, and your recovery code always opens the real one |
| **Private mark** | A coloured dot that only your real vault shows, so you always know which one you're in |
| **Recovery code** | A 20-character code that gets you back in if you forget your passphrase. Copy, download, print, or send it to Gmail or Google Keep |
| **Save all tabs** | One click saves every tab in the window into a new folder, like *Tabs · 1 Dec*. Rename it or **Undo** straight away, and **Open all** brings the whole set back in one window. In fullscreen, pick which window to save |
| **One-click save** | Press **Save** and the page goes into the folder you used last. The message that follows offers **Change** and **Undo** |
| **Folders** | Pick a folder when you want to, and make a new one on the spot. Rename or delete a folder from its **⋯** menu; deleting asks whether to move what's inside or delete it too, with **Undo** |
| **Go fullscreen** | One button opens your library in its own fullscreen window: folders down the side, a wide list with Folder and Last opened, and **Exit fullscreen** (<kbd>Esc</kbd>). Pressing it again brings that window forward instead of opening another |
| **Thumbnails** | In fullscreen, switch between List and Thumbnails. Cards show each page's image, or the site's icon when there isn't one. Only image addresses are saved, and images can be turned off |
| **Get images** | Bookmarks saved without a page image, like saved tabs or right-click saves, get one in a click. Chrome asks first, for just those sites, and the access is given back when it's done |
| **Keyboard first** | The search box is ready as soon as you unlock. Arrow keys move, <kbd>Enter</kbd> opens, <kbd>Shift</kbd>+<kbd>Enter</kbd> opens in the other mode, <kbd>/</kbd> jumps back to search |
| **Normal / Incognito switch** | Choose where links open. Inside an incognito window, links stay there and visits aren't recorded |
| **Your own order** | Sort by recently opened, recently added or name, or pick **My order** and drag bookmarks where you want them |
| **Encrypted notes** | Write notes with bulleted, numbered and check lists and links, in Sans, Serif or Mono, grouped by the same folders as your bookmarks |
| **Sync and backup** | Optional encrypted sync through your Google account, chosen during setup. Changes from two computers merge item by item. Encrypted `.vault` backups you can restore or merge |
| **Undo** | Deleting a bookmark or note happens straight away, with **Undo** if you change your mind |
| **Auto-lock** | Locks after 5, 15, 30 or 60 minutes of inactivity, and always when Chrome closes |
| **Day and night** | Follows your system theme, or pick Light or Dark yourself |
| **Quick access** | Right-click any page and choose **Save to Tuckmark**, or press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Y</kbd> (<kbd>⌘</kbd>+<kbd>Shift</kbd>+<kbd>Y</kbd> on Mac) |

## Screenshots

**Getting started:** create a passphrase and choose whether to sync, save your recovery code, unlock.

<img src="docs/screenshots/get-started.png" alt="Create passphrase screen with strength meter and the Chrome sync choice, the recovery code shown as a key slip with save options, and the lock screen">

**Saving and opening:** save in one click with **Change** and **Undo**, use the **⋯** menu on any bookmark, or search and open from the keyboard.

<img src="docs/screenshots/save-and-open.png" alt="Saved to Reading message with Change and Undo, the bookmark menu with Open in incognito, Edit or move and Delete, and a keyboard search with the first result highlighted">

**Save all tabs:** the highlighted strip above the footer saves every open tab in one click. The first time, Tuckmark explains Chrome's permission prompt before it appears. The new folder opens straight away, with **Rename**, **Undo** and **Open all**.

<img src="docs/screenshots/save-all-tabs.png" alt="Popup with a highlighted strip reading 6 tabs open in this window and a Save all button, the note explaining Chrome's tabs permission with Not now and Continue, and the new Tabs · 1 Dec folder with Saved 6 tabs, Rename and Undo">

**Notes and settings**

<img src="docs/screenshots/notes-and-settings-v2.png" alt="Notes grouped by folder, the note editor with bulleted, numbered and check lists, and the settings screen">

**Fullscreen:** the whole library on one screen, as a list or as thumbnails.

<img src="docs/screenshots/fullscreen-v2.png" alt="Fullscreen library in thumbnail view, sorted by My order: a folder sidebar and a grid of bookmark cards with drag handles, each with the page's image or site icon, title, site, folder and last opened">

**Night mode**

<img src="docs/screenshots/night-mode.png" alt="Library, notes, save page and lock screen in night mode">

## Install

Tuckmark isn't on the Chrome Web Store yet. To install it from this repository:

1. Click **Code → Download ZIP** above and unzip it, or run `git clone https://github.com/sharad2802/tuckmark.git`.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the `tuckmark` folder.
5. Pin Tuckmark from the puzzle-piece menu so the icon stays in your toolbar.
6. To open links in incognito, click **Details** on Tuckmark's card and turn on **Allow in Incognito**.

Requires Chrome 127 or later. It also works in Edge, Brave and other Chromium browsers.

## How to use it

### First run
1. Click the Tuckmark icon.
2. Choose a passphrase. Four random words, like `maple river window ninety`, are easy to remember and hard to guess.
3. Tick **Keep an encrypted copy in Chrome sync** if you want your vault on your other computers. Leave it off to keep everything on this device. You can change it later in Settings.
4. Save your recovery code: copy it, download it, print it, or keep it in a password manager. Tick the box and open your vault.

### Save a page
- Click the icon and press **Save** on the current page. It goes into the folder you used last, and the message at the top offers **Change** (pick another folder or rename it) and **Undo**.
- Or right-click anywhere on a page and choose **Save to Tuckmark** to pick the folder and name first. **New folder** makes one as you save.

### Save all your tabs
- With two or more web pages open, a highlighted strip above the footer says how many tabs are open. Press **Save all**: every web tab goes into a new folder named for the day, like **Tabs · 1 Dec**, and the folder opens.
- The first time, Tuckmark explains why Chrome will ask to "Read your browsing history". That's how Chrome names the `tabs` permission; Tuckmark only reads the title and address of your open tabs, and only when you press Save. Choose **Not now** and nothing changes. If you decline in Chrome, **Try again** asks once more.
- Browser pages like `chrome://extensions`, and the same address open twice, are skipped. The folder shows when it was saved and how many tabs were kept, like *6 of 7 tabs*.
- The tab you're on also gets its page image while saving; the others can get theirs with **Get images** in fullscreen.
- **Rename** and **Undo** sit in the strip right after saving. Reopen Tuckmark with the same tabs and the strip says they're already saved, with **Open folder**, so a second click can't make a copy.
- **Open all** reopens the whole folder in one new window, in Normal or Incognito, whichever the switch is set to.
- In fullscreen, the strip sits under the top bar. Pick one of your other windows by its first tab and tab count, then **Save tabs**. Incognito windows show only their tab count until you save them. The **×** hides the strip until you next open fullscreen.

### Open a link
- Set the switch at the top to **Normal** or **Incognito**, then click any bookmark.
- Or use the keyboard: <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Y</kbd>, type your passphrase and <kbd>Enter</kbd>, type a few letters of the bookmark and <kbd>Enter</kbd>. <kbd>Shift</kbd>+<kbd>Enter</kbd> opens it in the other mode.
- In an incognito window the switch is locked to Incognito, and links open right there.
- The **⋯** button on a bookmark opens it in the other mode, lets you edit or move it, or deletes it, with **Undo**.

### Sort and rearrange
- The sort button next to the search box (and next to **Add bookmark** in fullscreen) orders bookmarks by **Recently opened**, **Recently added**, **Name A–Z**, **Name Z–A** or **My order**. Tuckmark remembers your choice.
- In **My order**, drag a bookmark by its handle to move it, or focus the handle and use the arrow keys. New bookmarks go to the top. The order syncs with the rest of your vault.
- An empty folder says so, and offers to save the current page there or show everything.

### Fullscreen and thumbnails
- Press **Go fullscreen** at the bottom of the popup. Tuckmark opens in its own fullscreen window with the search box ready.
- From an incognito window, links in the fullscreen library open in incognito, without changing your default. Chrome doesn't let extension pages run inside incognito windows, so the library itself opens in a normal window; it never adds anything to your history.
- The sidebar switches between **Bookmarks**, **Notes** and **Settings**, and every screen stays in this layout. Notes show the list beside the open note.
- Pick a folder on the left, search, or use the arrow keys and <kbd>Enter</kbd>. Links open in the Chrome window you opened fullscreen from, so the library stays put.
- Bookmarks and notes saved from another tab or the popup show up straight away, without reloading.
- Fullscreen opens in **Thumbnails**. **List** / **Thumbnails** next to **Add bookmark** switches the view, and so does <kbd>V</kbd>. Tuckmark remembers your choice. In Thumbnails, the arrow keys move between cards.
- Each card shows the page's image. Images much taller or narrower than the card are shown whole over a blurred copy, instead of being cropped. Pages saved before 1.2, or saved by right-clicking a link, show the site's icon instead. To add the image, open the page and click the Tuckmark button: it's filled in on its own.
- Tuckmark only reads the page you are on, when you click its button. Every image address it finds is saved, and the first one that loads is shown. Images load only for cards on screen.
- Press **Exit fullscreen** or <kbd>Esc</kbd> to leave fullscreen.
- In Thumbnails, if some bookmarks have no page image (tabs saved with **Save all**, right-click saves, or pages saved before 1.2), a strip offers **Get images**. Chrome asks to let Tuckmark read just those sites, by name. Tuckmark then downloads each page without your cookies, reads its image tags the same way as when you save, and gives the access back when it's done. It shows its progress, then how many images it found. Pages with no image, or sites that can't be read, keep the site icon; opening the page and clicking the Tuckmark button still fills it in.
- Tuckmark looks for the page's picture in this order: its sharing tags (`og:image`, Twitter, JSON-LD), the video player's poster, image addresses in the page's player settings, other image tags, then the largest picture on the page, including lazily loaded ones (`data-…` attributes and `srcset`). Each bookmark keeps up to three image addresses, one of each kind first, and a card tries them in turn: for example sharing tag, then poster, then player settings, then the site icon. When a page is fetched again, images it already had stay first, so a card keeps its picture. A card only counts as broken when none of its images load, even with extra time. Pictures of at least 200 pixels are preferred, but a smaller one that loads still beats the site icon; it's shown whole over a blurred copy. Pages checked by an older version that found nothing, and cards whose saved image stopped loading, are offered again.
- Some sites answer a first visit with a short browser check instead of the page. Get images counts those separately and offers **Retry with cookies**, which fetches just those pages again with this browser's cookies for those sites, as when you visit them. It's asked for every time, and the site access is still given back afterwards. The check's pass in Chrome expires after a while; if a retry is still blocked, the strip says so, with **Open site**: visit the site once, then **Retry with cookies** within a few minutes.
- **Settings → Fullscreen → Show page images** turns images and site icons off. Cards then show the first letter, and Tuckmark makes no requests to websites at all.

### Notes
- Open the **Notes** tab and press **New note**. Notes save automatically as you type.
- Choose the folder from the menu at the top, or make a new one there. Use the toolbar for bold, italic, bulleted and numbered lists, checklists and links. <kbd>Enter</kbd> adds the next list item, and <kbd>Enter</kbd> on an empty one ends the list. Checklist items are real checkboxes, and the footer counts what's done.
- **Aa** at the end of the toolbar sets the note's font: **Sans**, **Serif** or **Mono**. Each note keeps its own.
- For longer writing, press **Open in a tab**. Deleting a note offers **Undo**.

### Rename or delete a folder
- In the popup, pick a folder: the line under the folder chips names it, with its counts and a **⋯** button. In fullscreen, the **⋯** appears when you point at a folder in the sidebar.
- **Rename folder** edits the name in place: <kbd>Enter</kbd> saves, <kbd>Esc</kbd> cancels.
- **Delete folder** removes an empty folder straight away. If it has bookmarks or notes, Tuckmark asks whether to **move them** to another folder (the one you used last is picked) or **delete them too**. Either way the message that follows has **Undo**, which brings back the folder and everything in it.

### Open tabs in Settings
- **Settings → Open tabs** shows whether Tuckmark may read your open tabs for **Save all tabs**, with **Remove access** to give the permission back to Chrome.
- **Save tabs bar in fullscreen** turns the fullscreen strip off for good. Its **×** only hides it until fullscreen opens again.

### Lock, back up and restore
- Press the lock icon to lock straight away, or let auto-lock do it.
- **Settings → Export backup** downloads an encrypted `.vault` file.
- **Settings → Restore** opens a tab where you pick a `.vault` file, enter the passphrase it was made with, and choose **Merge** or **Replace**. Only web addresses are restored.
- The footer always shows the sync status: **Synced**, **On this device only**, **Sync paused**, or **Sync full** when the vault is too big for Chrome sync. Chrome gives each extension about 100 KB; compressed, that's room for around 150 bookmarks with page images, or about twice as many without. Click it to open Settings.

### Decoy passphrase (optional)
1. **Settings → Decoy passphrase**. Enter your real passphrase, then a different decoy passphrase twice.
2. From now on the decoy passphrase opens a separate vault with harmless recipes and travel links. Any other wrong passphrase still shows an error, so a typo never lands you in the decoy.
3. To change what the decoy shows, open **Edit decoy bookmarks and notes** from the same screen.
4. Turn on a **private mark** in Settings. Your real vault shows a small coloured dot on the lock icon, and the decoy doesn't.

<img src="docs/screenshots/decoy.png" width="560" alt="Decoy passphrase setup screen next to the settings screen">

### Forgot your passphrase?
On the lock screen, choose **Use recovery code**, enter the code, and set a new passphrase. Without the passphrase or the recovery code, nobody can open the vault, including you. There's no back door.

## How it keeps your data safe

- A random 256-bit key encrypts the whole vault. Your passphrase only unlocks that key, so changing your passphrase doesn't re-encrypt everything.
- Data is compressed, then padded to set sizes (4, 6, 8, 12, 16, 24 KB and so on) before encryption, so the stored size gives little away about how much you've saved. The vault shrinks again when you delete things.
- Storage always holds two vault slots of equal size. Without a decoy, the second one is random data, so nobody can tell from the stored data whether a decoy exists.
- While unlocked, the key lives only in Chrome's memory-only session storage, which is cleared when Chrome closes.
- With sync on, each save first merges changes from your other computers. The newest passphrase and recovery code always win, so an out-of-date computer can't bring back an old one.
- The extension asks for five permissions: `storage`, `contextMenus`, `activeTab`, `alarms` and `scripting`. `scripting` only runs when you save the page you're on, to find its preview image. Tuckmark never reads your browsing history or your Chrome bookmarks.
- **Save all tabs** needs one more, `tabs`, which is optional: Chrome asks only when you first press **Save all**, so installing or updating Tuckmark never shows it. Chrome words it as "Read your browsing history", but Tuckmark only reads the titles and addresses of the tabs open right now, at the moment you press Save.
- **Get images** asks for access to specific sites, and only those that need an image: Chrome lists them by name. Tuckmark fetches each page once, without cookies, and removes the access as soon as it's done. Nothing is sent anywhere else. Pages are fetched without cookies, unless you press **Retry with cookies** for pages that asked for a browser check.
- Thumbnails store only image addresses, inside the encrypted vault. Images and site icons load from their websites only in fullscreen, and only while Show page images is on.

Full details are in [SECURITY.md](SECURITY.md), and what is and isn't collected is in [PRIVACY.md](PRIVACY.md).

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

## Tests

There are two test suites. GitHub runs both on every push, and the **Tests** badge at the top shows the latest result.

```sh
npm install          # once, for the browser tests
npm test             # 21 vault and encryption tests, run in Node in a few seconds
npm run test:e2e     # 149 end-to-end tests that drive the real extension in Chrome
```

The end-to-end suite loads Tuckmark into Chrome and clicks through it like a person would. It covers setup (including the sync choice), recovery codes (copy, download, print, Gmail, Keep), one-click save with Undo, saving all tabs (the permission note, declining, skipped pages, Rename, Undo, already-saved and Open all, in the popup and fullscreen), Get images (declining, fetching, sites that fail, browser-check pages and Retry with cookies, and the access given back), the image finder's video posters, player settings and lazy images, saving and editing bookmarks, the bookmark menu, keyboard search and opening, folders, search, normal and incognito opening, notes, lockout, themes, auto-lock (including the background timer), changing the passphrase, recovery, the decoy, the private mark, Chrome sync, export, delete, restore (merge and replace), right-click saving, Go fullscreen, sorting and dragging into your own order, empty folders, bulleted and numbered lists, note fonts, the fullscreen library in list and thumbnail views (site icons, page images, keyboard, and that nothing is loaded when images are off), and the preview finder for every kind of page tag it reads. It also checks that no title, address or passphrase ever reaches storage in plain text. Set `CHROME_PATH` to use a specific Chrome build.

The Node suite tests the vault code directly with a mocked `chrome.storage` that enforces Chrome's sync write limit. It covers encryption and unlocking, equal-size slots, the decoy, recovery codes, backups, large vaults (600 bookmarks), vaults saved before compression, the vault shrinking after deletes, how many bookmarks fit in sync, fast autosave staying inside sync limits, and two computers sharing one vault: edits merge, deletes stay deleted, and an out-of-date computer can't bring back an old passphrase or recovery code.

### Manual checks

Use these after loading the extension unpacked:

| # | Try this | You should see |
| --- | --- | --- |
| 1 | Create a vault with `1234` | "Use at least 10 characters" and no vault created |
| 2 | Continue past the recovery code without ticking the box | "Save the code first, then tick the box" |
| 3 | Press **Save** on the current page, then **Undo** | "Saved to …" appears, then the bookmark is gone again |
| 4 | Switch to **Incognito** and click a bookmark | It opens in an incognito window, if **Allow in Incognito** is on |
| 5 | Open the popup inside an incognito window | The switch is locked to Incognito and the footer says visits aren't recorded |
| 6 | Enter a wrong passphrase five times | A 5-minute countdown, with the field disabled |
| 7 | Set up a decoy, lock, and unlock with the decoy passphrase | Recipes and travel bookmarks, with no private mark |
| 8 | Export a backup, delete the vault, create a new one, then restore with **Merge** | Your bookmarks and notes come back |
| 9 | Set the theme to **Dark** | Every screen switches to night colours |
| 10 | Set auto-lock to 5 minutes and wait | The vault locks and asks for the passphrase again |

## Project layout

```
manifest.json      Manifest V3 configuration
background.js      Right-click menu, auto-lock timer, pending sync uploads
popup.html         The whole interface (also opens in a tab for restoring backups)
print.html         Printable recovery code page
js/crypto.js       Key derivation, key wrapping, compressed and padded encryption, recovery codes
js/vault.js        Storage, vault slots, decoy, backups, sync, lockout
js/session.js      Holds the unlocked key in memory-only session storage
js/views/          One file per group of screens
css/popup.css      Day and night themes
tests/             Node tests with a mocked chrome.storage
```

There's no build step and no dependencies. Everything is plain JavaScript modules, so you can edit a file and reload the extension.

## Support

Tuckmark is free, with no ads and no tracking. If it's useful to you, star the repo or support it from the extension's **Settings** page.

Found a bug or have an idea? [Open an issue](https://github.com/sharad2802/tuckmark/issues).

## Licence

[Sustainable Use License 1.0](LICENSE) © 2026 Sharad

You can use, change and share Tuckmark for personal and non-commercial purposes, free of charge. Selling it, or including it in a paid product, isn't allowed. The licence doesn't cover the Tuckmark name or logo.
