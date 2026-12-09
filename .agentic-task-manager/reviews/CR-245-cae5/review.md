+++
id = "01a22f2b-c840-729b-9fd6-3cae9942cae5"
number = 245
title = "optional.none() takes its type from what it is joined with"
status = "approved"
tasks = ["CMD-494"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T01:15:28Z
updated = 2026-12-01T05:40:41Z
+++

`optional.none()` takes its type from what it is joined with (CMD-494).

- **Spec §8.2:** your sentence, as written, and a changelog entry under Unreleased.
- **Conformance, `pure/optional-none-joined`:** an expression meant to give a number has an optional string on one branch by mistake, then multiplies by `2.0`. It is now refused when checked: `'*' can't be applied to string and double`, at the start of the operation, where the checker reports an operator's mistake. Before the fix it checked as `dyn` and failed only when that branch ran. A unit test checks the same message.
- **The checker fix itself** was committed earlier, in b3f15587: `types.rs`, `library.rs`, `check.rs` and its tests (both branch orders, nested conditionals, a list of `optional.of(1.5)` and `optional.none()`). It is outside this review's range, because other tasks' commits sit between: `git show b3f15587`.

All processor tests pass, conformance included.
