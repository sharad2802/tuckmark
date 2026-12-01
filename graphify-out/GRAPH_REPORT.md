# Graph Report - tuckmark  (2026-12-01)

## Corpus Check
- 37 files · ~45,532 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 470 nodes · 1296 edges · 17 communities (14 shown, 3 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 39 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1ff92582`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- vault.js
- h
- library.js
- e2e.mjs
- README.md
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

## Communities (17 total, 3 thin omitted)

### Community 0 - "vault.js"
Cohesion: 0.07
Nodes (79): AES, boxSize(), bucket(), dec, deriveKek(), distance(), enc, exportKey() (+71 more)

### Community 1 - "h"
Cohesion: 0.13
Nodes (45): LINKS, strength(), start(), applyTheme(), download(), field(), h(), header() (+37 more)

### Community 2 - "library.js"
Cohesion: 0.13
Nodes (42): domainOf(), initial(), relativeDay(), full(), fill(), highlight(), openMenu(), setView() (+34 more)

### Community 3 - "e2e.mjs"
Cohesion: 0.07
Nodes (34): remove(), remove(), app(), button(), data(), errors, EXT, failed (+26 more)

### Community 4 - "README.md"
Cohesion: 0.05
Nodes (35): Permissions, Privacy policy, Decoy passphrase (optional), Features, First run, Forgot your passphrase?, Fullscreen and thumbnails, How it keeps your data safe (+27 more)

### Community 5 - "manifest.json"
Cohesion: 0.06
Nodes (34): action, default_icon, default_popup, default_title, background, service_worker, type, commands (+26 more)

### Community 6 - "shell.js"
Cohesion: 0.12
Nodes (40): render(), decoyVault(), emptyVault(), uid(), dropMenu(), close(), icon(), SAVE_FAILED (+32 more)

### Community 7 - "steps"
Cohesion: 0.12
Nodes (16): jobs, test, name, on, pull_request, push, workflow_dispatch, branches (+8 more)

### Community 8 - "notes.js"
Cohesion: 0.22
Nodes (12): ITEMS, LABELS, MARKERS, noteBody(), draw(), focusBlock(), itemRow(), textBlock() (+4 more)

### Community 9 - "Improvement record"
Cohesion: 0.20
Nodes (9): 1.2.1 — previews that actually appear, 1.3.0 — list and thumbnail views, 2026-11-30 · Go fullscreen and link previews, 2026-11-30 · Lock now and open tabs, Decision 1: stop activity tracking from bringing the key back, Decision 2: lock pages that are already open, Decision: how fullscreen opens, Decision: how to get a preview image (+1 more)

### Community 12 - "tabs.js"
Cohesion: 0.24
Nodes (17): allSaved(), btn(), folderName(), hasTabsAccess(), otherWindows(), permissionDialog(), rename(), save() (+9 more)

### Community 13 - "package.json"
Cohesion: 0.20
Nodes (10): devDependencies, playwright@^1.50.0, name, private, scripts, test, test:e2e, type (+2 more)

### Community 15 - "preview.js"
Cohesion: 0.14
Nodes (24): capturePreview(), CHECK_PAGE, cleanPreview(), compactPreviews(), fetchPreview(), FINDER, findPreview(), probe() (+16 more)

### Community 16 - "app.js"
Cohesion: 0.19
Nodes (12): app, currentTab(), FULL_PANES, LIVE_VIEWS, params, root, start(), takePending() (+4 more)

## Knowledge Gaps
- **2 isolated node(s):** `./js/app.js`, `./js/vault.js`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 141 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `h()` connect `h` to `library.js`, `shell.js`, `notes.js`, `tabs.js`, `preview.js`, `app.js`?**
  _High betweenness centrality (0.105) - this node is a cross-community bridge._
- **What connects `./js/app.js`, `./js/vault.js` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `vault.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07175689479060265 - nodes in this community are weakly interconnected._
- **Why does `data()` connect `e2e.mjs` to `h`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._
- **Should `h` be split into smaller, more focused modules?**
  _Cohesion score 0.1282051282051282 - nodes in this community are weakly interconnected._
- **Why does `noteEdit()` connect `shell.js` to `notes.js`, `h`, `e2e.mjs`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `library.js` be split into smaller, more focused modules?**
  _Cohesion score 0.12525252525252525 - nodes in this community are weakly interconnected._