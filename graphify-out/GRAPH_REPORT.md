# Graph Report - tuckmark  (2026-11-30)

## Corpus Check
- 33 files · ~31,683 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 364 nodes · 975 edges · 12 communities (10 shown, 2 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 36 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `f590c170`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- vault.js
- h
- icon
- e2e.mjs
- README.md
- manifest.json
- app.js
- steps
- noteEdit
- Improvement record
- CLAUDE.md

## God Nodes (most connected - your core abstractions)
1. `h()` - 62 edges
2. `icon()` - 37 edges
3. `settings()` - 20 edges
4. `getRecord()` - 19 edges
5. `create()` - 18 edges
6. `field()` - 17 edges
7. `library()` - 17 edges
8. `noteEdit()` - 16 edges
9. `fsShell()` - 16 edges
10. `header()` - 14 edges

## Surprising Connections (you probably didn't know these)
- `onSubmit()` --indirect_call--> `data()`  [INFERRED]
  js/views/unlock.js → tests/e2e.mjs
- `remove()` --indirect_call--> `data()`  [INFERRED]
  js/views/notes.js → tests/e2e.mjs
- `fresh()` --calls--> `create()`  [EXTRACTED]
  tests/vault.test.mjs → js/vault.js
- `twoDevices()` --calls--> `unlock()`  [EXTRACTED]
  tests/vault.test.mjs → js/vault.js
- `onSubmit()` --calls--> `unlockWithRecovery()`  [EXTRACTED]
  js/views/unlock.js → js/vault.js

## Import Cycles
- None detected.

## Communities (12 total, 2 thin omitted)

### Community 0 - "vault.js"
Cohesion: 0.09
Nodes (69): AES, boxSize(), bucket(), dec, deriveKek(), distance(), enc, exportKey() (+61 more)

### Community 1 - "h"
Cohesion: 0.12
Nodes (40): LINKS, strength(), start(), download(), field(), header(), passwordInput(), showError() (+32 more)

### Community 2 - "icon"
Cohesion: 0.12
Nodes (53): render(), decoyVault(), emptyVault(), uid(), domainOf(), h(), icon(), initial() (+45 more)

### Community 3 - "e2e.mjs"
Cohesion: 0.07
Nodes (27): devDependencies, playwright@^1.50.0, name, private, scripts, test, test:e2e, type (+19 more)

### Community 4 - "README.md"
Cohesion: 0.06
Nodes (31): Permissions, Privacy policy, Decoy passphrase (optional), Features, First run, Forgot your passphrase?, Fullscreen and thumbnails, How it keeps your data safe (+23 more)

### Community 5 - "manifest.json"
Cohesion: 0.06
Nodes (32): action, default_icon, default_popup, default_title, background, service_worker, type, commands (+24 more)

### Community 6 - "app.js"
Cohesion: 0.13
Nodes (20): app, currentTab(), FULL_PANES, LIVE_VIEWS, params, root, start(), takePending() (+12 more)

### Community 7 - "steps"
Cohesion: 0.12
Nodes (16): jobs, test, name, on, pull_request, push, workflow_dispatch, branches (+8 more)

### Community 8 - "noteEdit"
Cohesion: 0.15
Nodes (18): isWebUrl(), merge(), remove(), noteBody(), checkRow(), draw(), focusBlock(), textBlock() (+10 more)

### Community 9 - "Improvement record"
Cohesion: 0.20
Nodes (9): 1.2.1 — previews that actually appear, 1.3.0 — list and thumbnail views, 2026-11-30 · Go fullscreen and link previews, 2026-11-30 · Lock now and open tabs, Decision 1: stop activity tracking from bringing the key back, Decision 2: lock pages that are already open, Decision: how fullscreen opens, Decision: how to get a preview image (+1 more)

## Knowledge Gaps
- **2 isolated node(s):** `./js/app.js`, `./js/vault.js`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 114 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `h()` connect `icon` to `noteEdit`, `h`, `app.js`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **What connects `./js/app.js`, `./js/vault.js` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `vault.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08524808524808525 - nodes in this community are weakly interconnected._
- **Why does `noteEdit()` connect `noteEdit` to `vault.js`, `h`, `icon`?**
  _High betweenness centrality (0.044) - this node is a cross-community bridge._
- **Should `h` be split into smaller, more focused modules?**
  _Cohesion score 0.11884057971014493 - nodes in this community are weakly interconnected._
- **Why does `data()` connect `noteEdit` to `h`, `e2e.mjs`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `icon` be split into smaller, more focused modules?**
  _Cohesion score 0.12240437158469945 - nodes in this community are weakly interconnected._