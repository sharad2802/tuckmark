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
