+++
id = "01a21f90-2d80-7403-824c-a6694fd285c1"
number = 204
title = "CEL optional values in the profile"
status = "approved"
tasks = ["CMD-468"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-28T00:31:12Z
updated = 2026-11-28T02:16:06Z
+++

CEL's optional types in the profile (decision 1 of `docs/typed-values-in-cel.md`).

## Spec

§8.2 names them, and how they behave: `.?` and `[?…]` give none for what isn't there; a select or an index on an optional reads its value and stays optional; a method isn't lifted (`optMap` calls one). An optional goes only where one is asked for (`orValue` gives a value). Changelog entry under Unreleased; conformance `expand/optional-values`.

## Processor (`crates/processor/src/cel/`)

- `types.rs`, `value.rs`: `Type::Optional`, `Value::Optional` (equal by value, JSON its value or `null`).
- `ast.rs`, `parser.rs`: `OptSelect` and `OptIndex`; the macros `optMap` and `optFlatMap`.
- `check.rs`, `eval.rs`: the rules above; a record's missing field read by `.?` is `dyn`, none when evaluated.
- `optionals.rs`: `optional.of` and `optional.none` as a library of their own (prefix `optional.`), and the methods `hasValue`, `value`, `orValue`, `or`, declared in `functions.rs`.
- `library.rs`: `Param::Optional` and `Any`; `Returns::Unwrapped`, `UnwrappedOr` and `Optional`.
- `functions/`: the catalog has them; an optional is offered its methods and `optMap`/`optFlatMap`, a list not.

## To check

- `optional` is a namespace unless a variable has that name.
- CI green, 99.05% lines.
