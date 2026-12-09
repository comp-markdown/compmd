+++
id = "01a23245-ea5d-7618-b42b-6db5df9616ad"
number = 264
title = "Host object types: the spec and conformance cases"
status = "approved"
tasks = ["CMD-514"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T15:42:52Z
updated = 2026-12-01T16:48:36Z
+++

The spec part of [host object types](docs/host-object-types.md) (CMD-490, CR-261, decision 11). **Approving this review is the go for the spec change**; CMD-515 to CMD-519 build it.

**The spec:**
- **§8.6, *Host objects* (new, after *Host sources*):** a host's declarations, values as `{"$object", "id"}` with `$object` reserved, the empty object for a source with no record, checking, unset fields, `has()` and `.?`, identity, reads (once per processing, a failed read F024, the budget), W128, and one object type per link. These are decisions 1 to 10, written as a processor's rules.
- **§8.2:** the type table gains a host's object type; the profile's exclusions say object types are CEL's without protobuf's parts; optional entries in map and list literals; pure expressions may type a variable by an object type.
- **§8.1 and §8.4:** an optional is shown as its value or nothing; an object is never written (F024).
- **§10.2:** F024's row names the object cases; W128 is new.
- **§13.1 and §13.2:** see below.
- **`spec/CHANGELOG.md`** has two entries under *Unreleased*. Nothing is cut yet: `cargo make spec-check` says a revision is owed, as it should before a push.

**Choices the design left open, please check:**
1. **Host objects are an optional feature** a processor claims (§13.1's table), `host-objects` in a case's `requires`. This lets the cases land now, skipped until CMD-518 claims the feature, and lets a processor without a host API conform.
2. **A `host:` value naming an undeclared type** (`{"$object": "Magazine"}`) is F026 for its source. The design said `$object` is reserved, but didn't give a code.
3. **W128 is reported at the `from`** of the data entry through which the first such value was read.
4. **Where F024 is reported:** an unknown field and a failed read are at the field's name in the expression. An object shown with `{{…}}` is at the path, as other interpolation F024s are.
5. **Optional entries and showing an optional** are covered in `expand/host-objects-reads` only. So they run with the feature, rather than in cases of their own that would fail until CMD-516/CMD-518.

**Conformance:**
- `expand/host-objects-reads`: every *Examples* row about reads, `has()`, `.?`, `optMap`, equality of one record read at different depths, `exists`, `map`, `filter` and `in` over `list<Book>`, `{{b.rating}}`, optional entries.
- `expand/host-objects-identity`: the parent cycle, siblings by `==`, the empty object equal to nothing, a source with no record.
- `expand/host-objects-F024`: an unknown field, an object shown, `book == "book-17"`, and a failed read, twice.
- `expand/host-objects-W128-F026`: two fields with values that don't fit, and an unknown type.
- `pure/host-objects`: `row.project.owner.name` and the due-date check.
- `pure/host-objects-unknown-field`: refused.

`context.json` gains `types` and `objects`, with `{"$readError": …}` for a failed read; a pure case holds them in `case.json`. The conformance README says so.

**Code:** `crates/processor/tests/conformance.rs` now skips pure cases that need an unclaimed feature, as the expand tests already did. Columns and results in the new cases were worked out by hand, so CMD-518 and CMD-519 will confirm them when they run.

Checked: the conformance tests pass (the new cases are skipped), `cargo fmt` is clean, and `cargo make site` passes.
