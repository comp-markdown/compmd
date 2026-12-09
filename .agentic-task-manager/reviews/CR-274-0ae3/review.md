+++
id = "01a233e8-a80e-77fa-a5c1-e399e0d20ae3"
number = 274
title = "Host object types: pure expressions and the WebAssembly build"
status = "approved"
tasks = ["CMD-519"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T23:20:15Z
updated = 2026-12-01T23:24:40Z
+++

Host object types in pure expressions and in the WebAssembly build ([the design](docs/host-object-types.md), decisions 1 and 8), so a host on JavaScript gives its objects as the Rust crate does (CMD-518).

## Pure expressions (the crate)

`Pure` needed no change: a variable is typed `Type::Object(ObjectRef::new(&types, "Task"))`, and its value is read with an `ObjectReader` (`reader.value(&json)`), both public already. `Pure` gains a doc example of it. The conformance runner reads a pure case's `types` and `objects`, so `pure/host-objects` and `pure/host-objects-unknown-field` pass; nothing is left on `NOT_YET_BUILT`, which is gone.

## The WebAssembly build (`@compmd/processor`)

- **The request:** `types` (the declarations) and `sources` (each `host:` source's type), given to `Processor::declaring`; declarations the processing refuses throw, naming each mistake.
- **`objectField(type, id, field)`**, an option of `process`, `OpenDocument` and `OpenDocumentJson` (`ProcessOptions.objectField`): the field's value, `undefined` when unset, a throw when the host can't read it (F024 with its message). `src/object-field-json.ts` wraps it so its answer crosses as JSON text (`{"value": …}`, `{}`, `{"error": "…"}`); `src/host_data.rs` reads that answer and checks the declarations (tested natively); `src/objects.rs` is only the JavaScript import, so it joins `lib.rs` and `reader.rs` in the coverage gate's ignore list (`Makefile.toml`). An open document keeps the host's objects for its reloads.
- **`PureExpression(source, variables, { types, objectField })`:** a variable may name one of `types`; each `evaluate` reads the objects' fields afresh. `PureObjects`, `TypeDeclaration`, `FieldDeclaration` and `ObjectField` are exported.
- Tests: the crate's native tests (a request with objects and a refused one, the answers, a pure variable that is an object), and the package's (`process` with `types`, `sources` and `objectField`, a typo refused when checked, a failed read through an open document, a pure expression reading through two links and failing).

## Docs

- The package's README: *A host's objects*, and the pure expression's object variables.
- The developers guide, chapter 26: W128 at *Stage 4a, load* now that the WebAssembly request takes types, with its trigger in `guides/test/part-5.test.ts`; F026 there names a source that isn't its named type. The authors guide, chapter 24: W128, in an author's words.

## Not here

The package's release notes: host objects come after the spec's draft 25, which 0.15.0's entry names, so they go in with the spec revision the release needs (CMD-503).
