# Do later

Ideas that are agreed but not built yet. Newest first.

## Reuse the fullscreen window
Every press of **Go fullscreen** opens another window, even when Tuckmark's fullscreen window is already open. Find the existing one (it's an extension page with `full` in its address) and bring it forward with `chrome.windows.update(id, { focused: true })` instead.

## Image for the active tab when saving all tabs
**Save all tabs** saves titles and addresses only. `activeTab` already lets Tuckmark read the tab you're on, so it could find that one tab's image while saving, with no new permission. The other tabs can use **Get images** in fullscreen.

## Delete a folder
There's no way to delete a folder yet, including the ones **Save all tabs** makes. Add **Delete folder** to the folder's menu, with **Undo** like bookmarks and notes. Decide first what happens to what's inside: delete it too, or move it to another folder.

## Settings row for open tabs
One row in **Settings** for the `tabs` permission that **Save all tabs** uses:
- show whether access is allowed, with **Remove access**, which calls `chrome.permissions.remove`
- turn the fullscreen **Save your open tabs** strip off or back on for good. Today its **×** hides it only until fullscreen opens again.

Once this exists, the permission note can say "You can turn this off in Settings" again.

## Group saved tab folders
Folders made by **Save all tabs** will pile up in the sidebar and the folder chips. Group them under a **Tab sessions** heading that can be collapsed. They're already marked in the vault (each has a `tabs` field), so no data change is needed.
