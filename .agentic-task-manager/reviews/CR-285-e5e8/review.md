+++
id = "01a23800-1ffd-70d0-abd0-c5a572f9e5e8"
number = 285
title = "The built-ins demos and pictures"
status = "approved"
tasks = ["CMD-506"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T18:24:22Z
updated = 2026-12-02T18:27:39Z
+++

CMD-506's second part, as decided in CR-284 (3a, and per-component pictures for the built-ins): the built-ins' demos and pictures, in `comp-markdown/index` (commit `d95178b` there, pushed; the Pages run has published them).

- **`builtins/core/` and `builtins/basics/`** in the index: each a demo with a section per component, headed by its name, each section an example that shows its source and what it draws (the basics' three demos, never committed in the sandbox, moved here and joined; a new one for core's twelve components, its `each` reading `data/ports.yaml`), the demo's picture and one per component in `previews/`. A `package.json` (named `@compmd-index/…`, private, never published) lets them be served as a pack is.
- **The builder** copies them into the built-ins' entries: `demo` with what it reads, `preview`, and `previews`, a map from each component to its picture, this index's own key (no spec change: a client ignores it, as CR-284 settled). A built-in's entry is written again when what it says changes, since it is ours; a registry version's still once. The Pages workflow runs on a change to `builtins/`.
- **`node tools/packs/take-previews.ts --builtins`** (this repository) takes them: each built-in's demo served by `@compmd/pack`, its picture, then one 16:9 clip from each section's heading; `docs/releases.md` says so.

Tests: the index's 18 (the built-ins' test checks the demo, its data, the picture and a picture per component); the tools' 96 (`sectionsOf`). Each picture was looked at: the inputs show their values, the basics draw.

Next: CMD-529, the Components page's cards per component, which shows these.
