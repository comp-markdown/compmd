+++
id = "01a233f9-4260-7029-8537-f4e67c44fb77"
number = 275
title = "Host object types: the language server"
status = "approved"
tasks = ["CMD-523"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T23:38:23Z
updated = 2026-12-02T00:33:28Z
+++

The language server checks a document with the host's object types, as processing does (CMD-518), so the editor refuses what processing refuses: [the design](docs/host-object-types.md), decision 2, Q3 as the maintainer settled it on 2026-12-01.

## Where the types come from

- **The setting:** `objectTypes`, `{types, sources}`, through `initializationOptions` and `workspace/didChangeConfiguration`, for an app that runs the server. It is read on its own (`Settings.object_types`, raw JSON), so one of the wrong shape is told and leaves the other settings as they are; a change processes every document again. The server holds it in `object_types::SettingTypes`, shared with each document's worker.
- **The file:** `compmd.config.json`'s `editor.objectTypes`, a relative path to a JSON file of the same shape, for an editor its user starts. **It sits under `editor`**, beside `editor.suggest`, since only an editor reads it; the design now says so. The worker reads it with the project, each time it processes, so a changed file (a watched `.json`) is read again.
- **The setting wins.** Without either, a document is checked as a host with no types does: `md.data.<source>` is `dyn`.
- **Refused declarations**, of the wrong shape, unreadable, or refused by `ObjectTypes::new` / `with_sources`, are told once (`window/showMessage`, a warning, `Output::Message`, deduplicated by the server), and the document is checked as with none.

## The configuration entry, everywhere it is read

`compmd-project` (`Editor.object_types`, checked: a `./`- or `../`-relative path to a `.json` file), `host-js` (the `ProjectConfig` it gives `@compmd/vite`), `@compmd/vite`'s `EditorOptions` and `ReadConfig`, and `compmd.config.schema.json`; their tests.

## Completion and hover

The processor's hints step through an object's fields (`hints/expression.rs`): `md.data.book.` offers the type's fields in declared order, each with its type and, as its doc, its label beside its identifier and its `doc`; hover on a field says the same, and on the source, its type and fields.

## Tests

- The server: the setting at `initialize` refuses `md.data.book.autor` and `md.data.book == "book-17"` when checked, and its removal checks again without them; a setting of the wrong shape is told (`server/tests/object_types.rs`). The worker: the setting, the file, neither, a change, refused declarations (`worker/tests.rs`). `object_types.rs` and `project.rs`: the choice, the messages, the file read.
- `compmd-project` and `@compmd/vite`: the entry and what it refuses; the schema.
- The processor's hints: fields offered with labels and docs.

Without types, the editor gives no host data, so the source is null (F026) and reading a field of it is F024 when evaluated; the tests count on that.

## Docs

The language server's README, its design (decision 12), the host object types' design, and the Neovim README.
