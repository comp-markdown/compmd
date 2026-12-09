+++
id = "01a22002-c779-7686-b8f8-f358366f53ab"
number = 205
title = "CEL matches and captures, RE2, in the profile"
status = "approved"
tasks = ["CMD-469"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-28T02:36:22Z
updated = 2026-11-28T07:00:37Z
+++

`matches` and `captures` in the profile (decision 2 of `docs/typed-values-in-cel.md`).

## Spec

§8.2 gains a "Patterns" bullet: `text.matches(pattern)`, and `text.captures(pattern)`, an `optional(list(string))` of the groups when the whole text matches. RE2's syntax: `\d`, `\s`, `\w`, `\b` ASCII; `\p{…}` a general category by its abbreviation, a script or `Any`; `\C` left out (my wording: a single byte has no meaning in text of characters). The pattern MUST be a string literal; one that isn't RE2's is F024. The sentence leaving `matches` out goes. Changelog entry; conformance `expand/patterns`; a line in the author's guide.

## Processor (`crates/processor/src/cel/`)

- `patterns.rs`: the literal check (called from `check.rs` after the call's types), compiling with a cache of 64 per thread, `matches`, `captures` (anchored as `\A(?:…)\z`) and its result size for the budget.
- `patterns/re2.rs`: RE2's syntax in the `regex` crate's. Written otherwise: ASCII `\d \s \w \b`; `\Q…\E`; `\p{^…}`; a `{` that starts no repetition; `[`, `&`, `~` and a `-` making no range inside a class. Refused: `\u…`, `\<`, flags `x u R`, `\p{name=value}`, binary properties, `a**`, counts over 1000, `\1`.
- `library.rs`: `Returns::OptionalStrings`. `functions.rs`: `Matches`, `Captures`; `matches` leaves `LEFT_OUT`.

## To check

- WebAssembly: `compmd_wasm.wasm` 3.33 MB → 3.84 MB (+516 KB), with only the Unicode data RE2 has (case folding, categories, scripts).
- Known gap: a script's four-letter alias (`\p{Grek}`) is taken; RE2 takes only the full name.
- CI green, 99.05% lines, 282.2 s.
