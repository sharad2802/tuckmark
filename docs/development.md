# Developing Tuckmark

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
site/              The website, published to GitHub Pages by .github/workflows/pages.yml
```

There's no build step and no dependencies. Everything is plain JavaScript modules, so you can edit a file and reload the extension.
