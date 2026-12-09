+++
id = "01a2146a-3b14-70ad-afec-ac89d888980a"
number = 149
title = "The language server’s core: documents, diagnostics, settings, watched files"
status = "approved"
tasks = ["CMD-416"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T20:33:55Z
updated = 2026-11-25T20:36:07Z
+++

The language server's core, `crates/lsp/` (`compmd-lsp`), task 4 of [the language server's design](docs/language-server.md#tasks).

## What to check

- **The main loop** (`server.rs`): `initialize` with the negotiated position encoding (UTF-32, else UTF-8, else UTF-16) and incremental sync; a `select!` over the client's messages and the workers' output. A document's worker (`worker.rs`) owns its processor, applies each change as a `TextEdit`, reprocesses the whole text on a change without a range, and posts diagnostics; a panic is caught and the document reprocessed at its next change.
- **A document's project**: root from `compmd-project`'s `root_of` with the workspace folders; configuration, folder and installed packs (`ChainedPacks`, new in `compmd-host`, asks each source in order); the translated policy, ambient packs and origins; `ComponentReader` for W104. A configuration that's wrong is an error at the document's top, never a crash.
- **Diagnostics** (`diagnostics.rs`): code, severity, range, related places in the same document, the catalog link; one in another document at the top, named `file:line:col:`.
- **Settings** (decision 12): `initializationOptions`, then `workspace/configuration` (section `compmd`) at start and at each `didChangeConfiguration` where the client supports it; otherwise `didChangeConfiguration`'s `settings`. An answer of `null` keeps the settings there were.
- **Watched files** (decision 8): registered with `client/registerCapability` where the client allows dynamic registration: `**/*.md`, `**/*.{json,yaml,yml,csv,tsv}` (the configuration, `package.json`, the npm and pnpm lock files and data files among them), `**/yarn.lock`. A simplification to look at: any change reloads **every** open document, not only those that read the file.
- **Tests**: the server driven over `Connection::memory()`; the binary over framed stdio and `--version`.
