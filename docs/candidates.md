# Improvement record

Rubric (fixed before scoring, 0–5 per dimension, weights from the Chrome Extension Builder team file): task success 25, security and privacy 20, usability and accessibility 20, architecture and reliability 15, test evidence 10, performance and cost 10. Hard blockers are rejected before scoring.

Evaluation was done by the same agent that wrote the code, one role after another. It was not independent.

## 2026-11-30 · Lock now and open tabs

**Baseline** (1.1.0, `8f8797d`, Chromium 153):
- Pressing Lock now with a real click left the unlock key stored in 10 of 10 tries. Reopening Tuckmark went straight back into the library.
- With a note open in a Tuckmark tab, locking from the popup left the note on screen 8 seconds later.

**Acceptance criteria**
1. A real click on Lock now removes the key every time, and reopening asks for the passphrase.
2. Locking anywhere (popup, tab or auto-lock) switches every open Tuckmark page to the lock screen within 1 second and drops the decrypted data.
3. No regressions: all unit and browser tests pass, the static check is clean, and no new permissions.

### Decision 1: stop activity tracking from bringing the key back

| Candidate | Idea | Gate | Score |
| --- | --- | --- | --- |
| A | Store the activity time under its own key, so recording activity never writes the unlock key | passes | **4.6** |
| B | Skip activity writes after a lock, using a counter inside each page | fails: another page can still write the key back | rejected |
| C | Route all session writes through the background script | passes | 3.4: more moving parts, and depends on the background script staying alive |

Selected **A**: the simplest change that meets criterion 1 across every Tuckmark page.

### Decision 2: lock pages that are already open

| Candidate | Idea | Gate | Score |
| --- | --- | --- | --- |
| A | Every page listens for the key being removed from session storage | passes | **4.7** |
| B | Each page checks for the key every few seconds | passes | 3.1: slower, and Chrome slows timers in hidden tabs |
| C | The locking page broadcasts a message to the others | passes | 3.5: misses locks done by the background auto-lock |

Selected **A**: it also covers auto-lock by the background script.

**Result** (`933e399`, Chromium 153):
- The key was kept in 0 of 10 real-click locks (was 10 of 10).
- The open tab locked 33 ms after Lock now (was: never).
- 18 unit and 77 browser tests pass, two of them new. The static check is clean, and no permissions were added.

Stopped after round 1: all three criteria passed.

## 2026-11-30 · Go fullscreen and link previews

**Acceptance criteria**
1. A **Go fullscreen** button in the popup header opens the library in its own fullscreen window.
2. The fullscreen library has a folder sidebar, a wide list, keyboard control, **Exit fullscreen**, and a Preview column with an eye on every row.
3. Hovering the eye shows the saved preview image. With no image it shows the title and address. With previews turned off, it makes no request to any website.
4. The preview is found once, at save time, from the page's own tags. Only the image's address is stored.
5. No regressions, and no permission that shows a broad install warning.

### Decision: how to get a preview image

| Candidate | Idea | Gate | Score |
| --- | --- | --- | --- |
| A | Read the page's preview tags at save time, store only the image address, load it on hover | passes | **4.4** |
| B | Screenshot the visible page at save time and store the image | passes | 3.6: about 4–20 KB per bookmark, and no help for right-click saves |
| C | A third-party screenshot service | fails: sends every bookmark address to a third party | rejected |
| D | Download and store the page's image | fails: needs access to every website | rejected |

Selected **A**, following the user's spec with these changes:
- Image size is measured by loading the image, not by partial downloads.
- The minimum is 200 px, not 600 × 315.
- The touch icon is used as the site icon, not as a preview.
- JSON-LD `@graph` and `itemprop` images are also read.

### Decision: how fullscreen opens

| Candidate | Idea | Score |
| --- | --- | --- |
| A | A new Chrome window in fullscreen state | **4.5** |
| B | A normal tab, with the user pressing the browser's own fullscreen key | 3.5: an extra step |
| C | The web Fullscreen API inside a tab | 3.0: needs a second click, and Esc behaves differently |

**Result** (1.2.0, Chromium 153):
- All 90 browser tests and 18 unit tests pass, 13 of them new.
- The preview finder has a test for each tag it reads, using fixture images.
- Hover, the no-image card, and previews-off (zero image requests) are each tested.
- Locking from the popup also locks the fullscreen window.
- The full capture path was checked against a test site in a throwaway build that was given access to that site in place of the toolbar click. It read the page's `og:image` (1812 × 978) and touch icon.

**Not verified:**
- A real toolbar click in Google Chrome (automation can't grant `activeTab`).
- Whether adding `scripting` shows an install warning.
- How the window looks in true fullscreen: headless Chromium reports the window as normal.

## 1.2.1 — previews that actually appear

Reported: thumbnails missing after installing 1.2.0.

- Found: pages were read *after* the bookmark was saved, and the image was measured inside the page for up to 3 s. Closing the popup in that time lost the preview. Bookmarks saved before 1.2.0 had none at all.
- Changed: the page is read before saving (capped at 1.5 s), every image address found is stored, and images are measured only when you hover. Opening the popup on a saved page with no preview fills it in.
- Fixed: measured sizes are cached per image, not per result, so one image found through two tags keeps the right source.
- Checked: capture on a page with a strict `img-src 'self'` policy took 17 ms; a logo image was skipped and the og:image (1812 × 978) was shown.

## 1.3.0 — list and thumbnail views

Asked for: drop the hover eye; add a List / Thumbnails switch; show site icons for bookmarks with no image.

- The hover card was clipped by the scrolling list and covered neighbouring rows. Replaced by a thumbnail grid, so no floating card is needed.
- Site icons: Chrome's `favicon` permission would give offline icons but adds an install warning. Chosen instead: load `/favicon.ico` (or the icon the page lists) from the site, only while Show page images is on; otherwise the first letter.
- Thumbnails load only when a card scrolls into view. Open and ⋯ sit on every card.
- Removed the 1.2.1 testing panel and console logs.
- Test note: Playwright drops any request ending in `/favicon.ico`, so the icon test uses a saved icon on a routed host. A real Chromium loads site favicons from an extension page normally.
