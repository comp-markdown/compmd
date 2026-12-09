+++
id = "01a237b4-7be6-71ae-966e-5f881ac26b3f"
number = 284
title = "The index built-in entries"
status = "approved"
tasks = ["CMD-506"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T17:01:44Z
updated = 2026-12-02T18:17:54Z
+++

I7 of the pack index: the built-ins' entries, in `comp-markdown/index` (commit `cfb93d4` there, pushed; this commit moves the submodule to it).

- `builder/built-ins.ts`: `@compmd/core`, the components an empty document can name, and `@compmd/basics`, what it can name beyond them once its host lists the basics as ambient (the processor serves its built-in packs only so). Both at the version of the `@compmd/processor` the builder runs (0.15.0 now), `builtIn: true`, with none of the registry's keys, each component with its kind and signature.
- `buildIndex` writes them once for each processor version, like any entry; `packs.json` and `names.json` list them first, as the companion says.

Tests: 18 (1 new: core gives `box`, `grid`, `if`, `each`; basics give `foldable`, `steps`, `tab`, `tabs`; listed first; written once). Type check clean.

Not done: the basics' demos. The task says CMD-12 wrote them in `npm-packages/sandbox/src/basics/demos/`, but that folder was never committed, and the builder reads the built-ins only from the published `@compmd/processor` (decision 16), which has no demos. The entries have no `demo` until that is settled (asked in the conversation).
