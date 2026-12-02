# Graph Report - tuckmark  (2026-12-02)

## Corpus Check
- 36 files · ~42,474 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 4 file(s) not represented in the graph (top: (none) 2, .css 2)

## Summary
- 487 nodes · 1315 edges · 22 communities (18 shown, 4 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 39 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `607d8d12`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- vault.js
- h
- library.js
- e2e.mjs
- How to use it
- manifest.json
- shell.js
- steps
- notes.js
- Improvement record
- CLAUDE.md
- tabs.js
- package.json
- Do later
- preview.js
- app.js
- README.md
- FAQ
- Security design
- Chrome Web Store listing
- PRIVACY.md

## God Nodes (most connected - your core abstractions)
1. `h()` - 83 edges
2. `icon()` - 52 edges
3. `full()` - 25 edges
4. `library()` - 22 edges
5. `fill()` - 21 edges
6. `getRecord()` - 20 edges
7. `settings()` - 20 edges
8. `field()` - 18 edges
9. `create()` - 18 edges
10. `noteEdit()` - 18 edges

## Surprising Connections (you probably didn't know these)
- `onSubmit()` --indirect_call--> `data()`  [INFERRED]
  js/views/unlock.js → tests/e2e.mjs
- `syncSize()` --calls--> `getRecord()`  [EXTRACTED]
  tests/vault.test.mjs → js/vault.js
- `remove()` --indirect_call--> `data()`  [INFERRED]
  js/views/notes.js → tests/e2e.mjs
- `fresh()` --calls--> `create()`  [EXTRACTED]
  tests/vault.test.mjs → js/vault.js
- `twoDevices()` --calls--> `unlock()`  [EXTRACTED]
  tests/vault.test.mjs → js/vault.js

## Import Cycles
- 2-file cycle: `js/views/folders.js -> js/views/library.js -> js/views/folders.js`

## Communities (22 total, 4 thin omitted)

### Community 0 - "vault.js"
Cohesion: 0.07
Nodes (80): start(), AES, boxSize(), bucket(), dec, deriveKek(), distance(), enc (+72 more)

### Community 1 - "h"
Cohesion: 0.14
Nodes (42): LINKS, strength(), applyTheme(), download(), field(), h(), header(), logoMark() (+34 more)

### Community 2 - "library.js"
Cohesion: 0.14
Nodes (37): domainOf(), initial(), full(), fill(), highlight(), openMenu(), setView(), matches() (+29 more)

### Community 3 - "e2e.mjs"
Cohesion: 0.07
Nodes (34): remove(), remove(), app(), button(), data(), errors, EXT, failed (+26 more)

### Community 4 - "How to use it"
Cohesion: 0.15
Nodes (13): Decoy passphrase (optional), First run, Forgot your passphrase?, Fullscreen and thumbnails, How to use it, Lock, back up and restore, Notes, Open a link (+5 more)

### Community 5 - "manifest.json"
Cohesion: 0.06
Nodes (34): action, default_icon, default_popup, default_title, background, service_worker, type, commands (+26 more)

### Community 6 - "shell.js"
Cohesion: 0.12
Nodes (42): dropMenu(), close(), icon(), relativeDay(), apply(), contents(), deleteFolder(), folderHead() (+34 more)

### Community 7 - "steps"
Cohesion: 0.12
Nodes (16): jobs, test, name, on, pull_request, push, workflow_dispatch, branches (+8 more)

### Community 8 - "notes.js"
Cohesion: 0.23
Nodes (11): ITEMS, LABELS, MARKERS, noteBody(), draw(), focusBlock(), itemRow(), textBlock() (+3 more)

### Community 9 - "Improvement record"
Cohesion: 0.20
Nodes (9): 1.2.1 — previews that actually appear, 1.3.0 — list and thumbnail views, 2026-11-30 · Go fullscreen and link previews, 2026-11-30 · Lock now and open tabs, Decision 1: stop activity tracking from bringing the key back, Decision 2: lock pages that are already open, Decision: how fullscreen opens, Decision: how to get a preview image (+1 more)

### Community 12 - "tabs.js"
Cohesion: 0.19
Nodes (20): decoyVault(), emptyVault(), uid(), allSaved(), btn(), folderName(), hasTabsAccess(), otherWindows() (+12 more)

### Community 13 - "package.json"
Cohesion: 0.20
Nodes (10): devDependencies, playwright@^1.50.0, name, private, scripts, test, test:e2e, type (+2 more)

### Community 15 - "preview.js"
Cohesion: 0.14
Nodes (25): capturePreview(), CHECK_PAGE, cleanPreview(), compactPreviews(), fetchPreview(), FINDER, findPreview(), probe() (+17 more)

### Community 16 - "app.js"
Cohesion: 0.14
Nodes (14): app, currentTab(), FULL_PANES, LIVE_VIEWS, params, render(), root, takePending() (+6 more)

### Community 17 - "README.md"
Cohesion: 0.17
Nodes (11): Features, How it keeps your data safe, How Tuckmark compares, Install, Licence, Manual checks, Project layout, Screenshots (+3 more)

### Community 18 - "FAQ"
Cohesion: 0.18
Nodes (11): Can I hide bookmarks from other people who use my computer?, Can I open my bookmarks in incognito?, Can the developer or Google read my bookmarks?, Can Tuckmark import my existing Chrome bookmarks?, Does it work in Edge, Brave or other browsers?, Does Tuckmark sync between computers?, FAQ, How do I password-protect bookmarks in Chrome? (+3 more)

### Community 19 - "Security design"
Cohesion: 0.18
Nodes (10): Failed attempts, Keys, Recovery code sharing, Reporting a problem, Security design, Slots and the decoy, Sync and backups, Unlocked state (+2 more)

### Community 20 - "Chrome Web Store listing"
Cohesion: 0.40
Nodes (4): Chrome Web Store listing, GitHub repository, Privacy tab, Store listing tab

## Knowledge Gaps
- **2 isolated node(s):** `./js/app.js`, `./js/vault.js`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 156 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `h()` connect `h` to `library.js`, `shell.js`, `notes.js`, `tabs.js`, `preview.js`, `app.js`?**
  _High betweenness centrality (0.098) - this node is a cross-community bridge._
- **What connects `./js/app.js`, `./js/vault.js` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `vault.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07066167290886392 - nodes in this community are weakly interconnected._
- **Why does `data()` connect `e2e.mjs` to `h`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `h` be split into smaller, more focused modules?**
  _Cohesion score 0.14122448979591837 - nodes in this community are weakly interconnected._
- **Why does `noteEdit()` connect `shell.js` to `notes.js`, `h`, `e2e.mjs`, `tabs.js`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Should `library.js` be split into smaller, more focused modules?**
  _Cohesion score 0.14102564102564102 - nodes in this community are weakly interconnected._