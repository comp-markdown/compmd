+++
id = "01a2200b-c7f5-7687-8f60-a71701c3dcdf"
number = 206
title = "CEL md.parseNumber and format in the profile"
status = "approved"
tasks = ["CMD-470"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-28T02:46:12Z
updated = 2026-11-28T07:00:45Z
+++

`md.parseNumber` and `format` in the profile (decisions 3 and 4 of `docs/typed-values-in-cel.md`).

## Spec (§8.2)

- The strings extension bullet gains `format`: `%s` (as interpolation writes), `%d` (an `int`), `%f`/`%.Nf` (a number, 6 or N decimals, half to even), `%%`; a width pads with spaces, or zeros after a `0` for `%d`/`%f`. One value per verb; any other verb or type is F024 (my wording; the design didn't say what too few or too many values are).
- A table row for `md.parseNumber(text)`: an `optional(double)`, trimmed, `-?digits(.digits)?` with an exponent or not, none otherwise, in every language.
- Changelog entry; conformance `expand/reading-and-showing-numbers`; a line in the author's guide.

## Processor

- `cel/format.rs`: the template read into text and verbs, each verb with its value; `format_size` works out the size for the budget without writing. Padding and decimals are written by hand (past 1100 decimals, a double's exact value is all zeros), because Rust's own widths panic above 65 535, which the budget allows.
- `md.rs`: `md.parseNumber`; `1e999` (not finite) is none.
- `library.rs`: `Returns::OptionalDouble`. `format` leaves `LEFT_OUT`.
- `cel/tests/profile/reading_and_showing.rs` runs the design's duration and distance examples.

## To check

- `%d` takes only an `int`, as the design says; data numbers are doubles, so `int(x)` is needed (the message says so).
- CI green, 99.05% lines, 269.3 s.
