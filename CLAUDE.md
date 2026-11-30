## Working on Tuckmark

- Commit as `Sharad <5706472+sharad2802@users.noreply.github.com>`. No co-author or session lines in commit messages.
- Keep code clean and minimal.
- New features and layout changes go on the design canvas first, for review, before they're built.
- Run `npm test` and `npm run test:e2e` before pushing.
- Never push to `main`. Put every change on a new branch and open a pull request; Sharad reviews and merges it.
- When a README image changes, give it a new file name with the next version (`hero.png` → `hero-v2.png` → `hero-v3.png`), remove the old file and point the README at the new one, so no cached copy of the old image is shown.

## graphify

Setup in a fresh environment: `pip install graphifyy`. Rebuild with `graphify update .` after code changes; the interactive map is `graphify-out/graph.html`.

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
