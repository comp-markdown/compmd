+++
id = "01a21185-1166-7225-8a13-6c14929ee809"
number = 136
title = "A public catalog of the expression functions"
status = "approved"
tasks = ["CMD-408"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T07:04:23Z
updated = 2026-11-25T16:16:15Z
+++

The catalog of the functions an expression can call (spec §8.2), `compmd::functions::all()`. It is the one source of their documentation, and the WebAssembly package gives it as `functions()`.

## What to check

- `crates/processor/src/functions.rs`: `Function`, `Kind`, `Signature`, `Param` and `Example`, serializable. Each `md.` function, each CEL function and method, and each macro has its signatures (params with names and types, and the result), a description, examples with their results, and its section.
- The entries live beside the functions. `Library::entry` (in `cel/overload.rs`) replaces the one-line `doc`. Each one is in `md.rs`, `cel/functions.rs` and `functions/macros.rs`.
- `functions/tests.rs`:
  - Every example evaluates to its result, at `EXAMPLE_RENDER`.
  - The catalog matches spec §8.2's tables both ways, with names and examples.
- The positional hints read the catalog. A function's hint now shows named params: `md.currency(n: number, code: string) → string`.
- **A spec change:** §8.2's `md.dateOf` example passed a string where a timestamp is taken. It now reads `md.daysBetween(md.dateOf(timestamp(md.doc.created)), md.today())`, with its entry under `### Unreleased`. Since the spec has changed, a spec revision (`cargo make spec-revision`) is needed before main is pushed.
- The crate's README, the Developer's Guide and the package's README name the catalog.

`cargo make ci` passes.
