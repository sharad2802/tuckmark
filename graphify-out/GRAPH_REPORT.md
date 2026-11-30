# Graph Report - tuckmark  (2026-11-30)

## Corpus Check
- 30 files · ~29,402 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 346 nodes · 913 edges · 11 communities (10 shown, 1 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 34 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `32975890`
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

## God Nodes (most connected - your core abstractions)
1. `h()` - 54 edges
2. `icon()` - 32 edges
3. `settings()` - 20 edges
4. `getRecord()` - 19 edges
5. `full()` - 19 edges
6. `create()` - 18 edges
7. `field()` - 17 edges
8. `library()` - 17 edges
9. `noteEdit()` - 15 edges
10. `header()` - 14 edges

## Surprising Connections (you probably didn't know these)
- `remove()` --indirect_call--> `data()`  [INFERRED]
  js/views/notes.js → tests/e2e.mjs
- `onSubmit()` --indirect_call--> `data()`  [INFERRED]
  js/views/unlock.js → tests/e2e.mjs
- `render()` --calls--> `h()`  [EXTRACTED]
  js/app.js → js/ui.js
- `fresh()` --calls--> `create()`  [EXTRACTED]
  tests/vault.test.mjs → js/vault.js
- `twoDevices()` --calls--> `unlock()`  [EXTRACTED]
  tests/vault.test.mjs → js/vault.js

## Import Cycles
- None detected.

## Communities (11 total, 1 thin omitted)

### Community 0 - "vault.js"
Cohesion: 0.09
Nodes (64): AES, boxSize(), bucket(), dec, deriveKek(), distance(), enc, exportKey() (+56 more)

### Community 1 - "h"
Cohesion: 0.13
Nodes (44): LINKS, strength(), start(), download(), field(), h(), header(), passwordInput() (+36 more)

### Community 2 - "icon"
Cohesion: 0.12
Nodes (46): decoyVault(), emptyVault(), uid(), domainOf(), icon(), initial(), relativeDay(), SAVE_FAILED (+38 more)

### Community 3 - "e2e.mjs"
Cohesion: 0.07
Nodes (28): devDependencies, playwright@^1.50.0, name, private, scripts, test, test:e2e, type (+20 more)

### Community 4 - "README.md"
Cohesion: 0.06
Nodes (31): Permissions, Privacy policy, Decoy passphrase (optional), Features, First run, Forgot your passphrase?, Fullscreen and thumbnails, How it keeps your data safe (+23 more)

### Community 5 - "manifest.json"
Cohesion: 0.06
Nodes (32): action, default_icon, default_popup, default_title, background, service_worker, type, commands (+24 more)

### Community 6 - "app.js"
Cohesion: 0.12
Nodes (21): app, currentTab(), LIVE_VIEWS, params, render(), root, start(), takePending() (+13 more)

### Community 7 - "steps"
Cohesion: 0.12
Nodes (16): jobs, test, name, on, pull_request, push, workflow_dispatch, branches (+8 more)

### Community 8 - "noteEdit"
Cohesion: 0.26
Nodes (12): isWebUrl(), merge(), remove(), noteEdit(), back(), changed(), openInTab(), prefixLine() (+4 more)

### Community 9 - "Improvement record"
Cohesion: 0.20
Nodes (9): 1.2.1 — previews that actually appear, 1.3.0 — list and thumbnail views, 2026-11-30 · Go fullscreen and link previews, 2026-11-30 · Lock now and open tabs, Decision 1: stop activity tracking from bringing the key back, Decision 2: lock pages that are already open, Decision: how fullscreen opens, Decision: how to get a preview image (+1 more)

## Knowledge Gaps
- **2 isolated node(s):** `./js/app.js`, `./js/vault.js`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 110 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `h()` connect `h` to `noteEdit`, `icon`, `app.js`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **What connects `./js/app.js`, `./js/vault.js` to the rest of the system?**
  _2 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `vault.js` be split into smaller, more focused modules?**
  _Cohesion score 0.09208523592085235 - nodes in this community are weakly interconnected._
- **Why does `noteEdit()` connect `noteEdit` to `vault.js`, `h`, `icon`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `h` be split into smaller, more focused modules?**
  _Cohesion score 0.12895927601809956 - nodes in this community are weakly interconnected._
- **Should `icon` be split into smaller, more focused modules?**
  _Cohesion score 0.11755102040816326 - nodes in this community are weakly interconnected._
- **Should `e2e.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.06827880512091039 - nodes in this community are weakly interconnected._