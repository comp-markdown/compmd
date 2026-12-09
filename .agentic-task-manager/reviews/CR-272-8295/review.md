+++
id = "01a233bc-8a68-7494-87d9-2e06d6dc8295"
number = 272
title = "Host object types: documents, with the sources typed before checking (B) and heterogeneous equality (C)"
status = "approved"
tasks = ["CMD-518"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T22:32:03Z
updated = 2026-12-01T22:36:06Z
+++

Host object types in documents, with B and C as the maintainer chose (2026-12-01): the host names each `host:` source's type before checking (B), and what still reaches `==` as `dyn` compares by CEL's heterogeneous equality (C). Commit 13e61e7 (round 1 of this task, before the question) brought objects into documents; this round adds B and C.

## The spec (§8.6, §13.2, changelog)

- **Declarations:** with its types, the host names each `host:` source's type by its name (after `host:`, up to any `?`): an object type, or `list<T>` of one. Anything else is refused as the declarations are.
- **Values:** a source whose value isn't of its named type is a failed source: its `fallback`, or F026.
- **Checking:** a named source has its type when the document is checked, so `md.data.book.autor` and `md.data.book == "book-17"` are F024 then. One named no type for is `dyn` until read; and, said plainly, a document checked by a host that names no type for its source finds field errors only when evaluated, and its comparisons with anything but an object of its type are silently `false`.
- **Identity:** through `dyn`, an object compared with anything but an object of its type is unequal, as CEL's heterogeneous equality has it.
- **§13.2:** `context.json` gains `sources`.

## The design (`docs/host-object-types.md`)

Decisions 2 and 3 record B, C and the Rust API. **Q3 is settled** (asked of the maintainer today): the language server takes the same set as an `objectTypes` setting (`initializationOptions`, `didChangeConfiguration`) and as an `objectTypes` file named in `compmd.config.json`, the setting winning. CMD-523 builds it, after this task.

## The processor

- `ObjectTypes::with_sources` checks and keeps the sources' types; `ObjectTypes::source(name)`.
- `Processor<Parsed>::declaring(Rc<ObjectTypes>)` gives them before checking; they live with the host's files, so an edit, a full re-parse and the examples keep them. `Data::objects()` now gives only the `Objects` (`HostObjects` is gone): the types come once, from `declaring`.
- Checking: the scope types `md.data.<source>` by its named type (`validate/scope.rs`, `DataSource::host_name`).
- Loading: the reader uses the declared types; a source whose value isn't its named type fails (`load.rs`, `is_of`).
- C needed no code: `==` between an object and anything else already falls to ordering, which has no order between them, so it is `false`. The new case pins it.

## Conformance

- `expand/host-objects-F024` names its sources' types and passes now, `book == "book-17"` refused when checked (off `NOT_YET_BUILT`).
- `expand/host-objects-dyn` (new): no sources named; `==` and `in` against a string are `false`, a field the type lacks is F024 when evaluated.
- `expand/host-objects-F026` (new): a plain record where a `Book` is named, and one object where `list<Book>` is, are F026.

## Docs

The processor's README; the developers guide, chapter 26: W128 under *Only in the Rust crate*, since only the crate takes types until CMD-519 (noted on CMD-519, with moving it to stage 4a then).
