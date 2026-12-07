# Do later

Ideas that are agreed but not built yet. Newest first.

## Lock and tidy up
A keyboard shortcut that locks Tuckmark straight away from any page, without opening the popup. A setting decides what else it does: close the tabs that were opened from Tuckmark, leave them, or ask. Tuckmark would remember which tabs it opened (tab IDs only, in session storage, never saved).

## Keep visits off the history list
An optional setting for links opened in a normal window: once the page has loaded, remove that address from browser history. It needs the optional `history` permission, asked for only when the setting is turned on. It can't hide pages reached by clicking on from there, so the setting should say so in one line.

## Tell me about failed unlocks
Count wrong passphrase attempts while locked, with the time of the latest one, kept inside the vault metadata. After the next successful unlock, show a short notice: "2 wrong passphrases since you last opened Tuckmark, latest today at 3:40 pm". The decoy vault shows its own count, so it never reveals the real one.

## A decoy that looks lived in
When setting up the decoy, let people tick a few interests (cooking, cricket, travel, news, shopping) and fill the decoy with well-known sites for those, with "last opened" dates spread over recent weeks. Today it starts with a fixed set of recipes and travel links.

## Stronger passphrase stretching
Move key derivation from PBKDF2 to a memory-hard function, such as Argon2id or scrypt, through a small WebAssembly build. Existing vaults need a migration: unlock with PBKDF2 as now, then re-wrap the key with the new function on the next save. The recovery code follows the same path. Benchmark on a low-end laptop so unlocking still feels instant.

## Say what Tuckmark can't do
Add a short section to the store listings and the website: Tuckmark can't stop someone watching your screen, malware on the computer, an administrator of a managed device, or a forensic copy taken while the vault is unlocked. SECURITY.md already covers this; the listings don't.

## Group saved tab folders
Folders made by **Save all tabs** will pile up in the sidebar and the folder chips. Group them under a **Tab sessions** heading that can be collapsed. They're already marked in the vault (each has a `tabs` field), so no data change is needed.
