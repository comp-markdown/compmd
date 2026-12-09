+++
id = "01a21642-28a5-764b-9e2c-b0e508f935a8"
number = 163
title = "CompMD own packs with no configuration, and adding their registry"
status = "approved"
tasks = ["CMD-429"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T05:09:24Z
updated = 2026-11-26T05:10:17Z
+++

CompMD's own packs with no configuration, and adding their registry (the language server's decision 4 and its exception, Q4).

## What changes

- **The editor's registries** (`project.rs`): the configuration's, plus npm for `@comp-markdown` when the configuration names no registry for it (neither `@comp-markdown` nor `*`). The server asks registries only for packs one of them covers (`Options::registry_of`, now public in compmd-host).
- **The warning** (`own_packs.rs`): an import that took a release of one of CompMD's own packs which isn't on the disk, when the site names no registry for them, gets a warning at its `from`: *your site can't load `@comp-markdown/notes`: install it, or add a registry*. It has no code: it isn't one of the spec's diagnostics. The processor gains `Processor::imported_packs()`: the release each of the document's own pack imports took, with where its `from` is.
- **The quick fix** (`features/code_actions/registry_fix.rs`), and **the question** (`window/showMessageRequest`, Add or Not now; once per project in a session, and only for a client that applies edits). Add sends `workspace/applyEdit`. Nothing is installed.
- **The edit** (`add_registry.rs`, on `json_object.rs`): it goes where the configuration is (`compmd.config.json`, or `package.json`'s `compmd`), or creates `compmd.config.json`. It inserts members and leaves the rest of the file as written: serde_json without `preserve_order` would sort the keys if the file were written out again. `fetch` is the configuration's for every registry. A value it already states stays. `"host"` stays when it already names registries, or when the project builds with `@compmd/vite`. Otherwise `"fetch": "direct"` is written, and the question says that npm then sees readers' addresses.

## Check

- Server tests against the local registry (`server/tests/own_packs.rs`):
  - with no configuration: the pack loads (F021 for a name it lacks), the warning, the question, the edit created on Add, and the quick fix;
  - Not now: the warning and its fix stay, and a second document of the project isn't asked again;
  - a site that names the registry: no warning.
- Unit tests of the edit (each kind of configuration file, and each `fetch` case), the JSON scanner, the editor's registries and `Places::holds`.
- docs/language-server.md, Q4: how `fetch` is chosen, where the edit goes, and asking once per project.
