+++
id = "01a20c0b-a9be-70a6-84a8-c584cf4702ea"
number = 104
title = "Processor: small parser fixes from the audit"
status = "approved"
tasks = ["CMD-287"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T05:33:40Z
updated = 2026-11-24T16:54:09Z
+++

The processor's small audit findings, one by one.

- **A bare `number`:** validation already refuses `inf`, `nan` and `1e999` (`Form::Number` requires a finite value), so they were F009 before `Value::bare` read them. The audit's "Plausible" doesn't hold. `bare` now takes only a finite value too, so the two can't drift. Tests: validation's `kinds_accept_what_their_type_reads` covers each of the five words, and a new `bare` test. The spec doesn't define a bare number's grammar further (`+5`, `.5`), so nothing narrower without a spec change.
- **CEL escapes:** `\x`, `\u`, `\U` and octal escapes read their digits with `to_digit`, so a sign (`\x+1`, `\u+041`, `\x-1`) is a bad escape. `from_str_radix` took one before. Tested in the lexer's string test.
- **The inline fallback slice:** `component` slices with `get`, so raw text whose `[` the matcher can't close (`:a[`) gives an empty fallback rather than a panic (`[3..2]` before). New test. `line.rs` was already safe: its range comes only from a match, so `close > after`.
- **Frontmatter nesting:** not changed. The spec settles no nesting limit for frontmatter, and the task makes the change conditional on one.
- **Push once:** the task names it R6, but the audit's R6 is iframe creation; this is under "Smaller" in its refactors. There were eight places, not seven. Each internal list is an `IndexSet` now: the loader's `missing` and `pending`, `Chosen.needed`, a round's library names, the fonts' families, and `load::sources`' lists. The public `Needed` and `Pending` keep their `Vec` fields, filled from sets. `add` in `examples.rs` merges through an `IndexSet`. `NeededPack` derives `Hash`, an addition to the public type.
