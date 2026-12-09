+++
id = "01a22014-9dbf-74c7-82e5-6e29910e6fdf"
number = 207
title = "Bounded evaluation and pure expressions: spec and build design"
status = "approved"
tasks = ["CMD-471"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-28T02:55:51Z
updated = 2026-11-28T07:00:52Z
+++

Decisions 6 and 7 of `docs/typed-values-in-cel.md`: the spec, the bound in the processor, and the build design of the pure-expression API. The API is built after this design is approved, in a later round of this review.

## Spec (§8.2)

- **Bounded evaluation:** MUST bound each evaluation; F024 past it, at the expression's first column (my choice: where a bound runs out differs between processors, so conformance can't compare it); 100,000 steps assumed by conformance; MAY bound lower.
- **Pure expressions:** the host's variables only; no `md`, none of `md.now`, `md.today`, `md.dateOf`, `md.startOf` or the locale's functions; a timestamp getter names its zone as an offset. F024 when compiled.
- Changelog entry; conformance `expand/bounded-evaluation`.

## Processor

- `Error::reported_at()`: a spent budget at column 1 in a document's F024; `Error::at()` still says where it ran out.

## Design to review: `crates/processor/docs/pure-expressions.md`

- `compmd::cel::Pure` (`compile`, `result_type`, `evaluate`); what is refused and where; a checker `Profile` for getters without a zone; the WebAssembly `PureExpression`; `conformance/pure/` cases.
- **Open (decision 3):** may a pure expression name an IANA time zone, from the host's data? Proposed: no; the spec text says offsets only.
- `md.startOf` is refused whole, though only `"week"` reads the locale.

CI green, 99.03% lines, 266.5 s.
