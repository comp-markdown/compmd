+++
id = "01a21afa-1d3c-76a0-9ba9-211fef4e0e14"
number = 181
title = "Values as inlay hints"
status = "approved"
tasks = ["CMD-442"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T03:08:48Z
updated = 2026-11-27T06:43:26Z
+++

T5 of the approved design (decision 9): an interpolation's value and an expression's result as inlay hints, without a `kind`, on by default, `compmd.render.values` to turn them off. The README's new section *Values as inlay hints* says how they read.

## What to look at

- **A new processor API, `compmd::evaluations` and `Processor<Expanded>::evaluations()`:** nothing kept the values a render evaluated, and `evaluate()` sees only the document's scope (not an `each` item, not a definition's params), and would show branches the render never took. The expander now records, for each interpolation and expression param written in the processed document, its first value (none when one evaluation failed, or for a value it can't write, F024) and how many times it was evaluated. Blocks keep their own, moved on edits as their reports are, so it holds after an incremental edit. Not kept: untaken branches, other documents, examples, URLs' interpolations, declared defaults.
- **A side fix:** every interpolation in an image's alt text shared the first one's place (for F024 too); each has its own now.
- **The label:** `= ` and the value as the processor writes it into text (§8.1); null and an empty string as `=` alone (`null` in the tooltip); a list `[3 items]`, a map `{2 keys}`, the JSON in the tooltip; over 40 characters cut with `…`. Evaluated more than once: the first and the count, `= Ada, … (3)`. A failed one: no hint.
- **Where:** after the `}}` or the `)`, from the processor's tokens, `paddingLeft`; only those in the asked range.
- **Refresh:** `workspace/inlayHint/refresh`, only to a client with `refreshSupport`, when the setting changes and when the hints' labels change after a change or a reload (not when they only move).
- **A test layout to know of:** `crates/processor/tests/evaluations.rs` is one more test file beside the crate's dozen, as its other areas are; `docs/code/rust.md` asks for one test binary per package, which the crate doesn't follow yet. Folding them into one is a refactor of its own.

## Follow-ups

The WebAssembly package doesn't expose `evaluations()` yet, and the editor packages don't declare `compmd.render.values` in their settings schemas (VS Code's, when it is built).

## Checks

`cargo make ci` green (263 s), lines 99.07%; the new files at 100%; conformance unchanged.
