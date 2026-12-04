# Chrome Web Store listing

Copy for the Developer Dashboard. Search in the store matches the name, the summary and the description, so the words people type ("private bookmarks", "password protect bookmarks", "hide bookmarks", "encrypted notes") appear in normal sentences below. Don't add a keyword list: the store's keyword spam policy rejects it.

## Store listing tab

**Name** (from `manifest.json`)
Tuckmark – Secure, Private Bookmarks & Notes

**Summary** (from `manifest.json` `description`, 132 characters max)
Hide and password-protect bookmarks and notes. Encrypted on your device, with incognito opening, a decoy passphrase and backups.

**Category:** Productivity → Tools
**Language:** English

**Detailed description**

```
Tuckmark keeps private bookmarks and notes behind a passphrase. Everything is encrypted on your device, so nobody who opens your browser can see what you've saved.

Chrome's own bookmarks are visible to anyone using your computer, and incognito forgets everything when you close it. Tuckmark gives you a locked, encrypted place for the links and notes you want to keep to yourself, and opens them in a normal tab or incognito, your choice. Keep your interview prep and job search apart from your work bookmarks, even on a laptop other people use.

WHAT YOU CAN DO
• Password-protect bookmarks: save any page in one click, or right-click and choose Save to Tuckmark
• Save all tabs: put every open tab into a new folder, then reopen them together later
• Open links in incognito: one switch decides where links open, so visits stay out of your history
• Write encrypted notes with bulleted, numbered and check lists
• Sort into folders, search from the keyboard, and drag bookmarks into your own order
• Go fullscreen to see your whole library as a list or as thumbnails with page images
• Decoy passphrase: if someone makes you unlock, type the decoy and a harmless vault opens instead
• Recovery code: get back in if you forget your passphrase
• Optional encrypted sync through your Google account, with changes merged across computers
• Encrypted backups you can restore or merge
• Auto-lock after 5 to 60 minutes, and always when Chrome closes
• Day and night themes, and Ctrl+Shift+Y (⌘+Shift+Y on Mac) to open it

HOW YOUR DATA IS PROTECTED
• AES-256-GCM encryption, with your passphrase stretched by PBKDF2 (600,000 rounds) and never stored
• No account, no server, no analytics, no ads
• Tuckmark never reads your Chrome bookmarks or browsing history
• Extra permissions are asked for only when you use the feature that needs them, and site access for page images is given back as soon as it's done
• Free, with all the code public on GitHub: https://github.com/sharad2802/tuckmark

Tuckmark also works in Microsoft Edge, Brave and other Chromium browsers.

Website: https://sharad2802.github.io/tuckmark/
```

**Screenshots** (1280×800, up to 5; captions are for your reference)
1. Library with one-click Save and the Normal / Incognito switch
2. Fullscreen library in thumbnail view
3. Save all tabs into a folder
4. Encrypted notes with lists
5. Setup: passphrase, sync choice and recovery code

**Small promo tile** (440×280, optional but shown in store collections): icon, "Tuckmark", "Private bookmarks, locked and encrypted".

**Homepage URL:** https://sharad2802.github.io/tuckmark/
**Support URL:** https://github.com/sharad2802/tuckmark/issues

## Privacy tab

**Single purpose**
Tuckmark stores the user's bookmarks and notes in an encrypted, passphrase-locked vault and opens them in normal or incognito windows.

**Permission justifications**

| Permission | Justification |
| --- | --- |
| `storage` | Stores the encrypted vault and the user's settings. |
| `contextMenus` | Adds the "Save to Tuckmark" item to the right-click menu. |
| `activeTab` | Reads the current page's title and address when the user saves it. |
| `alarms` | Locks the vault after the chosen period of inactivity. |
| `scripting` | When the user saves the current page, reads that page's preview image tags so the bookmark can show a thumbnail. Runs only on that save. |
| `tabs` (optional) | Requested only when the user first presses Save all. Reads the titles and addresses of open tabs at that moment to save them into the vault. |
| Host permissions (optional) | Requested only when the user presses Get images, for the named sites of bookmarks that have no image. Each page is fetched once to read its image tags, then the access is removed. |

**Remote code:** No, I am not using remote code.

**Data usage**
- Web history: the addresses and titles of pages the user chooses to save. Kept only inside the encrypted vault on the device, or in the user's own Chrome sync if they turn it on. Never sent to the developer.
- Website content: image addresses read from pages the user saves or asks Get images for, kept inside the encrypted vault.
- Tick all three certifications: not sold to third parties, not used for unrelated purposes, not used for creditworthiness or lending.

**Privacy policy URL:** https://github.com/sharad2802/tuckmark/blob/main/PRIVACY.md

## GitHub repository

**About:** Private, encrypted bookmarks and notes for Chrome. Password-protect bookmarks, open them in incognito, decoy passphrase, encrypted sync and backups. No servers, no tracking.

**Website:** https://sharad2802.github.io/tuckmark/

**Topics:** `chrome-extension`, `bookmarks`, `bookmark-manager`, `private-bookmarks`, `password-protected`, `encrypted-notes`, `incognito`, `privacy`, `encryption`, `aes-256`, `manifest-v3`, `notes`, `security`

**Store page:** https://chromewebstore.google.com/detail/tuckmark-%E2%80%93-secure-private/jcpjpajjgokifnnldknnpngandimcaji
