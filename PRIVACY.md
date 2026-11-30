# Privacy policy

Tuckmark doesn't collect, send or sell any data.

- Bookmarks, notes and folder names are encrypted on your device before they are stored.
- Chrome sync is off unless you turn it on during setup or in Settings. If you turn it on, the encrypted vault is stored in your Google account through Chrome's own sync. Nobody, including the developer, can read it without your passphrase.
- Tuckmark has no server, no analytics and no third-party code.
- Page images: when you save the page you're on, Tuckmark reads that page's preview image tags and stores the image addresses in your encrypted vault. In fullscreen, Tuckmark loads those images, and each site's icon (`/favicon.ico`, or the icon the page lists), from their websites, the same way any web page shows an image. Turn off **Settings → Fullscreen → Show page images** and Tuckmark makes no requests to websites.
- Save all tabs: Tuckmark reads your open tabs' titles and addresses only when you press **Save all** (or **Save tabs** in fullscreen), and saves them straight into your encrypted vault. Nothing else is read or kept.
- Opening a support link (Buy Me a Coffee, GitHub) takes you to that website, which has its own privacy policy.

## Permissions

| Permission | Why |
| --- | --- |
| `storage` | Keep the encrypted vault and your settings |
| `contextMenus` | The "Save to Tuckmark" right-click item |
| `activeTab` | Read the current page's title and address when you save it |
| `alarms` | Lock the vault after you've been away |
| `scripting` | Read the preview image tags of the page you're saving, only when you save it |
| `tabs` (optional) | Only asked for the first time you press **Save all**. Lets Tuckmark read the title and address of each open tab, and only when you press Save. Chrome shows it as "Read your browsing history". Tuckmark never reads your history itself |

Contact: open an issue on the project's GitHub page.
