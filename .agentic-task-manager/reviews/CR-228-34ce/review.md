+++
id = "01a22935-a2c9-776e-925a-dccfe05f34ce"
number = 228
title = "Program::paths: an expression’s read paths"
status = "approved"
tasks = ["CMD-485"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-29T21:28:30Z
updated = 2026-11-29T21:36:12Z
+++

`Program::paths(root)` as the design (CR-227) says. `cargo make ci` green (322 s: packages 200 s, coverage 72 s at 99.04%, wasm 18 s, doctests 16 s).

- **`cel/paths.rs`**: `ReadPath`, `Segment` (`Field` with its range and `FieldBy`, `Index`, `Each`), and the walk: `path_of` says what path an expression stands for (a `filter`'s result marked, so an index of it is `Each`), `walk` gives each path where its chain ends, `within` walks what a path holds besides itself (computed indexes, a `filter`'s predicate), `comprehension` binds its variable to the range's path and `Each` (the optional's own path for `optMap` and `optFlatMap`) and gives the range only when the variable isn't read.
- **`Program`** keeps its source, for where a string literal index ends (`lexer::string_end`, the lexer's own reading of a literal); its equality is still its expression's.
- **Tests**: the design's table, nesting, shadowing (a variable hiding the root), `filter` (indexed, optionally, read whole), values with no path, optionals, every kind of expression, ranges in code points; `string_end`'s.
- **The design**: accepted, with two points settled in building it: `optMap` and `optFlatMap` bind the optional's value at its path, and paths come in the order they end. The processor's README, 0.14.0's entry (in the release's commit, still unpushed).
