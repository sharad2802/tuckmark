# Graph Report - tuckmark  (2026-12-01)

## Corpus Check
- 36 files · ~41,903 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 453 nodes · 1233 edges · 16 communities (14 shown, 2 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 38 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1a762784`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- vault.js
- h
- library.js
- e2e.mjs
- README.md
- manifest.json
- app.js
- steps
- notes.js
- Improvement record
- CLAUDE.md
- tabs.js
- package.json
- Do later
- preview.js

## God Nodes (most connected - your core abstractions)
1. `h()` - 78 edges
2. `icon()` - 49 edges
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
- `remove()` --indirect_call--> `data()`  [INFERRED]
  js/views/notes.js → tests/e2e.mjs
- `syncSize()` --calls--> `getRecord()`  [EXTRACTED]
  tests/vault.test.mjs → js/vault.js
- `fresh()` --calls--> `create()`  [EXTRACTED]
  tests/vault.test.mjs → js/vault.js
- `fresh()` --calls--> `flushSync()`  [EXTRACTED]
  tests/vault.test.mjs → js/vault.js

## Import Cycles
- None detected.

## Communities (16 total, 2 thin omitted)

### Community 0 - "vault.js"
Cohesion: 0.07
Nodes (78): AES, boxSize(), bucket(), dec, deriveKek(), distance(), enc, exportKey() (+70 more)

### Community 1 - "h"
Cohesion: 0.12
Nodes (55): LINKS, strength(), start(), applyTheme(), download(), dropMenu(), field(), h() (+47 more)

### Community 2 - "library.js"
Cohesion: 0.14
Nodes (39): domainOf(), initial(), setSettings(), full(), fill(), highlight(), openMenu(), setView() (+31 more)

### Community 3 - "e2e.mjs"
Cohesion: 0.07
Nodes (32): remove(), remove(), app(), button(), data(), errors, EXT, failed (+24 more)

### Community 4 - "README.md"
Cohesion: 0.06
Nodes (33): Permissions, Privacy policy, Decoy passphrase (optional), Features, First run, Forgot your passphrase?, Fullscreen and thumbnails, How it keeps your data safe (+25 more)

### Community 5 - "manifest.json"
Cohesion: 0.06
Nodes (34): action, default_icon, default_popup, default_title, background, service_worker, type, commands (+26 more)

### Community 6 - "app.js"
Cohesion: 0.18
Nodes (13): app, currentTab(), FULL_PANES, LIVE_VIEWS, params, render(), root, start() (+5 more)

### Community 7 - "steps"
Cohesion: 0.12
Nodes (16): jobs, test, name, on, pull_request, push, workflow_dispatch, branches (+8 more)

### Community 8 - "notes.js"
Cohesion: 0.12
Nodes (29): relativeDay(), brandBar(), searchBox(), sectionTabs(), ITEMS, LABELS, MARKERS, noteBody() (+21 more)

### Community 9 - "Improvement record"
Cohesion: 0.20
Nodes (9): 1.2.1 — previews that actually appear, 1.3.0 — list and thumbnail views, 2026-11-30 · Go fullscreen and link previews, 2026-11-30 · Lock now and open tabs, Decision 1: stop activity tracking from bringing the key back, Decision 2: lock pages that are already open, Decision: how fullscreen opens, Decision: how to get a preview image (+1 more)

### Community 12 - "tabs.js"
Cohesion: 0.18
Nodes (21): decoyVault(), emptyVault(), uid(), close(), allSaved(), btn(), folderName(), hasTabsAccess() (+13 more)

### Community 13 - "package.json"
Cohesion: 0.20
Nodes (10): devDependencies, playwright@^1.50.0, name, private, scripts, test, test:e2e, type (+2 more)

### Community 14 - "Do later"
Cohesion: 0.29
Nodes (6): Delete a folder, Do later, Group saved tab folders, Image for the active tab when saving all tabs, Reuse the fullscreen window, Settings row for open tabs

### Community 15 - "preview.js"
Cohesion: 0.16
Nodes (21): capturePreview(), cleanPreview(), compactPreviews(), fetchPreview(), findPreview(), probe(), resolvePreview(), sizes (+13 more)

## Knowledge Gaps
- **2 isolated node(s):** `./js/app.js`, `./js/vault.js`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 141 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `h()` connect `h` to `library.js`, `app.js`, `notes.js`, `tabs.js`, `preview.js`?**
  _High betweenness centrality (0.097) - this node is a cross-community bridge._
- **What connects `./js/app.js`, `./js/vault.js` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `vault.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07183908045977011 - nodes in this community are weakly interconnected._
- **Why does `data()` connect `e2e.mjs` to `h`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `h` be split into smaller, more focused modules?**
  _Cohesion score 0.11507936507936507 - nodes in this community are weakly interconnected._
- **Why does `noteEdit()` connect `notes.js` to `h`, `e2e.mjs`, `tabs.js`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._
- **Should `library.js` be split into smaller, more focused modules?**
  _Cohesion score 0.13704994192799072 - nodes in this community are weakly interconnected._