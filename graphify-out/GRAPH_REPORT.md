# Graph Report - tuckmark  (2026-12-01)

## Corpus Check
- 33 files · ~34,652 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 388 nodes · 1057 edges · 13 communities (11 shown, 2 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 38 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0022e069`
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
- icon

## God Nodes (most connected - your core abstractions)
1. `h()` - 67 edges
2. `icon()` - 41 edges
3. `full()` - 22 edges
4. `library()` - 20 edges
5. `settings()` - 20 edges
6. `getRecord()` - 19 edges
7. `fill()` - 19 edges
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

## Communities (13 total, 2 thin omitted)

### Community 0 - "vault.js"
Cohesion: 0.08
Nodes (71): AES, boxSize(), bucket(), dec, deriveKek(), distance(), enc, exportKey() (+63 more)

### Community 1 - "h"
Cohesion: 0.14
Nodes (43): LINKS, strength(), applyTheme(), download(), field(), h(), header(), passwordInput() (+35 more)

### Community 2 - "library.js"
Cohesion: 0.14
Nodes (37): domainOf(), initial(), setSettings(), full(), fill(), highlight(), openMenu(), setView() (+29 more)

### Community 3 - "e2e.mjs"
Cohesion: 0.06
Nodes (31): remove(), remove(), devDependencies, playwright@^1.50.0, name, private, scripts, test (+23 more)

### Community 4 - "README.md"
Cohesion: 0.06
Nodes (32): Permissions, Privacy policy, Decoy passphrase (optional), Features, First run, Forgot your passphrase?, Fullscreen and thumbnails, How it keeps your data safe (+24 more)

### Community 5 - "manifest.json"
Cohesion: 0.06
Nodes (32): action, default_icon, default_popup, default_title, background, service_worker, type, commands (+24 more)

### Community 6 - "app.js"
Cohesion: 0.12
Nodes (21): app, currentTab(), FULL_PANES, LIVE_VIEWS, params, root, start(), takePending() (+13 more)

### Community 7 - "steps"
Cohesion: 0.12
Nodes (16): jobs, test, name, on, pull_request, push, workflow_dispatch, branches (+8 more)

### Community 8 - "noteBody"
Cohesion: 0.23
Nodes (11): ITEMS, LABELS, MARKERS, noteBody(), draw(), focusBlock(), itemRow(), textBlock() (+3 more)

### Community 9 - "Improvement record"
Cohesion: 0.20
Nodes (9): 1.2.1 — previews that actually appear, 1.3.0 — list and thumbnail views, 2026-11-30 · Go fullscreen and link previews, 2026-11-30 · Lock now and open tabs, Decision 1: stop activity tracking from bringing the key back, Decision 2: lock pages that are already open, Decision: how fullscreen opens, Decision: how to get a preview image (+1 more)

### Community 12 - "icon"
Cohesion: 0.14
Nodes (33): render(), decoyVault(), emptyVault(), uid(), dropMenu(), icon(), logoMark(), relativeDay() (+25 more)

## Knowledge Gaps
- **2 isolated node(s):** `./js/app.js`, `./js/vault.js`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 123 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `h()` connect `h` to `noteBody`, `library.js`, `icon`, `app.js`?**
  _High betweenness centrality (0.087) - this node is a cross-community bridge._
- **What connects `./js/app.js`, `./js/vault.js` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `vault.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07839506172839507 - nodes in this community are weakly interconnected._
- **Why does `noteEdit()` connect `icon` to `noteBody`, `h`, `e2e.mjs`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `h` be split into smaller, more focused modules?**
  _Cohesion score 0.13568627450980392 - nodes in this community are weakly interconnected._
- **Why does `data()` connect `e2e.mjs` to `h`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `library.js` be split into smaller, more focused modules?**
  _Cohesion score 0.14358974358974358 - nodes in this community are weakly interconnected._