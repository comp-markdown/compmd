+++
id = "01a24a7f-bfea-73e6-b1e8-5d1606263990"
number = 353
title = "Functions in expressions: the language server"
status = "approved"
tasks = ["CMD-598"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T08:36:55Z
updated = 2026-12-06T08:58:00Z
+++

The language server and the hints now know the functions a document defines or imports (spec §7.9).

- **Hover:** a call of the document's own function, or of an import's (`text.shout`), shows its fence's signature and `doc`. A new catalog kind, `defined`, is built from the fence header (`functions/defined.rs`).
- **Completion:** where a value starts, the document's own functions. After an import's namespace (`text.`), its functions. After an extension's (`math.`), CEL's. Each completion carries its function, so the server takes the kind and documentation from it. The server's own name lookup (`markdown::function_named`) is gone.
- **Signature help:** `text.shout(`, `initial(` and `math.greatest(` resolve by namespace. Anything else is a method.
- **Go to definition:** an own function goes to its fence. An imported one goes to the fence in the file it comes from: the resolver records that document per namespace (`function_documents`). An `md.` function goes to its signature in `@compmd/core`.
- **Also:** the wasm package's types (`DefinitionSite`, `Completion.function`, kind `defined`) and `docs/language-server.md`.

To check: `hints/defined_function.rs` (how a name is resolved), `hints/expression.rs` (`functions_after`, `function`), and the tests in `hints/tests/functions.rs`. A new catalog test makes sure every name a hint offers is in the catalog, since `function_completion` now drops a name the catalog lacks.

fmt, clippy, the processor's and language server's tests, coverage (99.00%) and the wasm lint pass.
