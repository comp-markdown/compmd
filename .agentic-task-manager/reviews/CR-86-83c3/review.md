+++
id = "01a20b4d-9f96-732a-aefd-0371418883c3"
number = 86
title = "CEL spends for a value before building it"
status = "approved"
tasks = ["CMD-280"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T02:06:06Z
updated = 2026-11-24T02:44:04Z
+++

Closes audit S6 and the `in`/`==` point of S28: the CEL budget is spent before a large value is built, and comparisons cost what they visit.

- An `Overload` may declare its result's size (`.sized(size)`, a `Size` function of its arguments, worked out without building the result). `replace`, `split` and `join` declare theirs (in `strings.rs`, beside each function), `md.list` its own (`lists::written_size`, an upper bound: each element's characters, or 32 for a scalar, and 16 for its separator). The evaluator spends a declared size before the call (`built_by`); an overload without one is spent for once built, as before. `md.` functions reach the evaluator through a new `Functions::result_size`, `None` by default.
- `+` of strings or lists spends its result's size before it builds it (`BinaryOp::result_size`).
- `==`, `!=` and `in` count each pair of values they compare (`Value::equals_visiting`), and the evaluator spends that.
- A string literal costs its characters.
- Tests (`cel/tests/errors/budget.rs`): the 50,000 × 50,000 `replace`, `split('').join(x)`, `x + x`, a long `md.list`, a long literal, and the quadratic `filter(r, r in x)` and a deep `==` each end with the budget error; each declared size equals its result's on the edge cases (an empty `old`, an empty separator, limits); the exact steps a few calls cost. The differential tests still agree.

To check: `md.list`'s bound is an over-estimate by design; the budget for ordinary expressions grows a little (literals, comparisons).
