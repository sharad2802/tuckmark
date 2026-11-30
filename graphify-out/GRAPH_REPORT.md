# Graph Report - tuckmark  (2026-12-01)

## Corpus Check
- 35 files · ~39,186 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 425 nodes · 1158 edges · 15 communities (13 shown, 2 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 38 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a153f072`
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
- noteBody
- Improvement record
- CLAUDE.md
- tabs.js
- package.json
- Do later

## God Nodes (most connected - your core abstractions)
1. `h()` - 74 edges
2. `icon()` - 46 edges
3. `full()` - 24 edges
4. `library()` - 22 edges
5. `fill()` - 21 edges
6. `settings()` - 20 edges
7. `getRecord()` - 19 edges
8. `field()` - 18 edges
9. `create()` - 18 edges
10. `noteEdit()` - 18 edges

## Surprising Connections (you probably didn't know these)
- `onSubmit()` --indirect_call--> `data()`  [INFERRED]
  js/views/unlock.js → tests/e2e.mjs
- `remove()` --indirect_call--> `data()`  [INFERRED]
  js/views/notes.js → tests/e2e.mjs
- `fresh()` --calls--> `create()`  [EXTRACTED]
  tests/vault.test.mjs → js/vault.js
- `twoDevices()` --calls--> `unlock()`  [EXTRACTED]
  tests/vault.test.mjs → js/vault.js
- `fresh()` --calls--> `flushSync()`  [EXTRACTED]
  tests/vault.test.mjs → js/vault.js

## Import Cycles
- None detected.

## Communities (15 total, 2 thin omitted)

### Community 0 - "vault.js"
Cohesion: 0.08
Nodes (70): AES, boxSize(), bucket(), dec, deriveKek(), distance(), enc, exportKey() (+62 more)

### Community 1 - "h"
Cohesion: 0.13
Nodes (45): LINKS, strength(), start(), applyTheme(), download(), field(), h(), header() (+37 more)

### Community 2 - "library.js"
Cohesion: 0.10
Nodes (62): domainOf(), dropMenu(), icon(), initial(), logoMark(), relativeDay(), SAVE_FAILED, setSettings() (+54 more)

### Community 3 - "e2e.mjs"
Cohesion: 0.08
Nodes (29): remove(), app(), button(), data(), errors, EXT, failed, fakeTabs() (+21 more)

### Community 4 - "README.md"
Cohesion: 0.06
Nodes (33): Permissions, Privacy policy, Decoy passphrase (optional), Features, First run, Forgot your passphrase?, Fullscreen and thumbnails, How it keeps your data safe (+25 more)

### Community 5 - "manifest.json"
Cohesion: 0.06
Nodes (33): action, default_icon, default_popup, default_title, background, service_worker, type, commands (+25 more)

### Community 6 - "app.js"
Cohesion: 0.12
Nodes (20): app, currentTab(), FULL_PANES, LIVE_VIEWS, params, render(), root, start() (+12 more)

### Community 7 - "steps"
Cohesion: 0.12
Nodes (16): jobs, test, name, on, pull_request, push, workflow_dispatch, branches (+8 more)

### Community 8 - "noteBody"
Cohesion: 0.15
Nodes (19): ITEMS, LABELS, MARKERS, noteBody(), draw(), focusBlock(), itemRow(), textBlock() (+11 more)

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
Cohesion: 0.40
Nodes (4): Delete a folder, Do later, Group saved tab folders, Settings row for open tabs

## Knowledge Gaps
- **2 isolated node(s):** `./js/app.js`, `./js/vault.js`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 132 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `h()` connect `h` to `noteBody`, `library.js`, `tabs.js`, `app.js`?**
  _High betweenness centrality (0.096) - this node is a cross-community bridge._
- **What connects `./js/app.js`, `./js/vault.js` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `vault.js` be split into smaller, more focused modules?**
  _Cohesion score 0.083089905874716 - nodes in this community are weakly interconnected._
- **Why does `data()` connect `e2e.mjs` to `h`?**
  _High betweenness centrality (0.049) - this node is a cross-community bridge._
- **Should `h` be split into smaller, more focused modules?**
  _Cohesion score 0.12844702467343977 - nodes in this community are weakly interconnected._
- **Why does `noteEdit()` connect `noteBody` to `h`, `library.js`, `e2e.mjs`, `tabs.js`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._
- **Should `library.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09678878335594754 - nodes in this community are weakly interconnected._