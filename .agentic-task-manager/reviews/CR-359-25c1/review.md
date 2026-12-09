+++
id = "01a24e11-9a57-774d-8ec9-0220516b25c1"
number = 359
title = "The index builder writes a pack's functions, on processor 0.17.0"
status = "approved"
tasks = ["CMD-605"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T01:15:06Z
updated = 2026-12-07T01:17:54Z
+++

The index builder writes a pack's functions, on processor 0.17.0. The change is in the index submodule, commit 756abe3 (`comp-markdown/index`); this range only moves the submodule to it.

- `package.json` and `package-lock.json`: `@compmd/processor` and `@compmd/registry` at `^0.17.0`.
- `builder/entry.ts`:
  - an entry's `functions`, each `{name, signature}` as the parse tree writes the function fence's header;
  - only the functions the document defines and `md.export.functions` names (a list or `"*"`), in document order, never an imported one;
  - left out when there are none.
- `builder/lists.ts`: `packs.json`'s `functions` and `functionSummaries` (the first line of `doc`), from the newest entry; neither key when it has none.
- Tests:
  - a document exporting two of its three functions;
  - `"*"` with a function imported from another document;
  - none exported;
  - the two lists, and neither key when the newest version has no functions.

**It also restores the built-ins' categories.** The index commit a8299fe made those categories come from the processor's signatures, but the index still ran processor 0.15, whose signatures have none. The live index's `@compmd/core` and `@compmd/basics` 0.15.0 entries therefore have no categories, and the website's component index shows their cards under Other. With 0.17.0 the builder writes 0.17.0 built-in entries with their categories (core in layout, logic and data; the basics in layout), and `packs.json` lists the newest.

**Not done here:** the `@compmd/core` entry doesn't list core's own functions. `builtInEntries` lists components only, and the task covers a pack's exported functions.
