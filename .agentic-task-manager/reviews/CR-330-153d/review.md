+++
id = "01a2459e-496a-759f-a1d2-7ee8e52e153d"
number = 330
title = "A host’s object fields take any type of the profile"
status = "approved"
tasks = ["CMD-553"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T09:52:11Z
updated = 2026-12-05T20:44:57Z
+++

A host's object field takes any value type of the expressions' profile, one rule in place of a closed list, as settled on the task. Spec wording for review here (the spec go was given).

## Spec (§8.6), to read closely

- **Declarations:** "A field's type is any value type of the profile (section 8.2), by its CEL name or its CompMD one: `string`, `number` (`double`), `boolean` (`bool`), `int`, `uint`, `timestamp`, `duration`; or `date` or a grammar type…, `list<T>` or `map<T>`, or an object type." Followed by a sentence saying why: a value CEL has a type for needs no spec change; one it has none for (an amount with its currency) is an object type of the app's. The profile has no `bytes`, so the list is complete.
- `timestamp` joins `date` and the grammar types as having no zero value (so optional or a `default`).
- **Values:** each crosses as CEL's JSON mapping writes it: a number for `number`, `int`, `uint` (whole, and not below zero for `uint`); RFC 3339 text for a `timestamp`; `"5400s"` for a `duration`; a `default` written the same way.
- **Unset fields:** zero values gain `0` and `duration("0s")`.
- Changelog entry under Unreleased; `docs/host-object-types.md` decision on types updated; conformance README.

## Processor

- `host::FieldType` gains `Int`, `Uint`, `Timestamp`, `Duration`; `double` and `bool` read as `Number` and `Boolean`. `fits` uses the evaluator's own `timestamp()` and `duration()` parsers, so a `default` that doesn't parse is refused with the declarations.
- `cel/object_type.rs` maps them to the checker's types; `cel/object_reader.rs` reads them as typed values, and now reads a `default` by its type too (before, `Value::from_json` would have made an `int` default a double and a `timestamp` default a string).
- Hover and completion show `timestamp`, `optional(timestamp)`, `duration` from the field's CEL type: no change needed there, tested in `hints/expression/tests.rs`.
- Breaking for Rust: `FieldType` has four new variants (README 0.17.0).

## Conformance

- `pure/host-objects-cel-types`: the request's expressions: `task.end.value() - task.start` (a duration), `task.start.getHours('UTC')`, `task.spent.orValue(duration('0s')) > duration('1h')`, `int` and `uint` arithmetic; `start` given as `"tomorrow"` reads as its default.
- `pure/host-objects-timestamp-F024`: `task.start + 1` refused when compiled, so the checker types the field.
- `expand/host-objects-cel-types-W128`: a `timestamp` and a `duration` that don't parse, one W128 each; a timestamp interpolated as RFC 3339.
- A `default` that isn't RFC 3339 text, and a `timestamp` with neither `?` nor `default`, refused: unit tests in `host/object_types.rs` (a declaration error is the host's, not a document's diagnostic, so no conformance case).

## Checks

Processor tests pass (601 unit, conformance, doctests); clippy clean; `cargo make ci` running. `spec-check` asks for a revision cut before the next push, as expected.
