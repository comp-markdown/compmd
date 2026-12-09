+++
id = "01a22103-9728-7123-b2b5-d3133e28435d"
number = 208
title = "Pure expressions: the API, the binding and the conformance cases"
status = "approved"
tasks = ["CMD-471"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-28T07:16:53Z
updated = 2026-11-28T17:42:36Z
+++

Round 2: the pure-expression API, built as `crates/processor/docs/pure-expressions.md` says (approved in round 1, IANA zones as proposed: offsets only).

## Processor

- `compmd::cel::Pure` (`src/cel/pure.rs`): `compile(source, &scope)`, `result_type()`, `evaluate(&values)`. A scope with a variable `md` is refused at the first column.
- The checker takes a `Profile` (`Document`, `Pure`; `src/cel/check.rs`). In `Pure`, `md` is refused where it is read, unless a comprehension's own variable is called `md`. A timestamp's method without arguments, the getters in `md.tz`, is refused at its name.
- `src/cel/pure/functions.rs`: `PureSignatures` takes only the `md.` functions of `PURE`, so a new function is refused until it is listed. A test checks that `PURE` and `RENDER` together are `MdFunction::ALL`. `PureRender` calls them through an `Md` of no render; its `offset` knows only offsets.

## WebAssembly

- `PureExpression`, with `PureExpressionError`, in `@compmd/processor` (`src/pure-expression.ts`, `src/pure.rs`, tested natively and in vitest).
- **Changed from the design:** `evaluate` gives `{error}`, not `{diagnostic}`. That is the `Evaluated` type an open document's `evaluate` gives. The constructor throws a `PureExpressionError` that carries `diagnostic`.

## Conformance (spec §13.2, approved with the design)

- §13.2 says what a pure case is, and the changelog entry names `pure/`. The README lists it.
- There are nine cases under `conformance/pure/`: the design's duration and distance, the three refusals, a getter without a zone, an offset against an IANA name, and a bounded evaluation.
- `tests/conformance.rs` runs them. `common::cases` now gives only cases with a document. The comparison takes numbers by value.

## To check

- Calls are reported at the function's name, as in a document: `md.number` at the `n`.
- The messages: "a pure expression reads only its own variables, not md", "can't call md.today(), which reads the render or its locale", "has no md.tz: name the time zone, an offset such as getHours(\"+00:00\")".
