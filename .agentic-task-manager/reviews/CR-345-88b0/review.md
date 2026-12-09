+++
id = "01a249e5-6b84-739c-aa5a-b6dd39f988b0"
number = 345
title = "CEL extensions and md.encodeUriComponent in the processor"
status = "approved"
tasks = ["CMD-596"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T05:48:21Z
updated = 2026-12-06T05:57:39Z
+++

The processor computes what spec §8.2 now lists (approved in CR-343):
- CEL's common extensions;
- `md.encodeUriComponent`;
- F024 for the seven removed `md.` functions, with the CEL form as the message and as a fix where it can be written from the arguments.

The catalogue, hints, conformance cases and the repository's uses (guides, website, the playground tour) follow it.

**Checks:**
- `cargo test -p compmd` and clippy are clean, and coverage is 99.03%.
- The guides pass but for one test, chapter 26's catalogue, which waits for F039 in CMD-597.

## Choices the spec doesn't settle

1. **A `NaN` in `sort` or `sortBy`** is an error. In cel-go, the result depends on where the `NaN` is.
2. **Sorting is stable**, as the spec says. cel-go's isn't, so equal keys may come out in another order than cel-go gives.
3. **Mixed `int` and `double` in `sort`** is an error, as in cel-go. The old `md.sort` took mixed numbers.
4. **The regex functions:**
   - `regex.replace`'s 4-argument form (a count) is left out, since the spec lists only the 3-argument one;
   - `regex.extract` and `extractAll` refuse a pattern with more than one group when the expression is checked;
   - an empty group gives none, as in cel-go.
5. **`math.round`, `ceil`, `floor` and `trunc`** take `double`s only, as in cel-go.
6. **No `existsOne` alias**, only `exists_one`.
7. **A variable named like an extension's namespace** (`math`, `lists`, `regex`) takes the call: `math.round(x)`, with a variable `math`, is a method on the variable. §7.9 says the opposite for defined functions' namespaces: the function wins. Which should hold for the extensions' namespaces?
8. **`slice` needs `int`s**, so a number from data needs `int(…)`. The guides' next-work-day example uses `[?list.first()]`, since `slice` fails on an empty list.
9. **`md.encodeUriComponent` is pure**, so a host's pure expressions can call it.

## What to check

- **`crates/processor/src/cel/`:**
  - the libraries: `lists.rs`, `math.rs`, `sets.rs`, `regexes.rs` and `namespaces.rs`;
  - `rewrite.rs`, the fixes;
  - the macros in `parser.rs`, `check.rs` and `eval.rs`.
- **`md/`:** `removed.rs` and `uri_component.rs`.
- **The catalogue:** `functions/`.
- **The conformance cases:** `conformance/pure/*-extension*`, `encode-uri-component` and `removed-md-function-F024`.
- **The rewritten uses:** the guides' chapters 5, 8, 14 and 24, the website's data page, the playground tour and the MDX blog post.
