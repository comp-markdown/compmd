+++
id = "01a256cf-30c4-70c8-abe5-490cd04c2ac6"
number = 403
title = "Unit tests for every case; coverage counts them alone"
status = "approved"
tasks = ["CMD-646"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-08T17:59:08Z
updated = 2026-12-08T18:08:37Z
+++

Coverage now counts the unit tests only; every case the missed lines showed has a unit test.

What to check:

- `Makefile.toml`: `dev` (clippy, then coverage of the unit tests with the missed lines listed), `integration` (the integration tests and the documentation examples on coverage's build), and `ci` running both. `AGENTS.md` names `cargo make dev`.
- The language server's worker takes a `DocumentProcessor` (`document_processor.rs`, `compmd_processor.rs`, `worker_backends.rs`), so `worker/tests/recovery.rs` gives one that panics. The design note is in `docs/language-server.md`.
- The fixes the tests found:
  - `expand/flow.rs`: an `if` given `null` is F024, with the conformance case `expand/flow-value-type-F024`;
  - `word_at` splits on any whitespace, so a function name after a tab is found;
  - `host/src/registry/proxy.rs` no longer adds `"versions": null` to metadata without versions. This is in compmd-host, so CMD-642 (0.18.0) depends on this task.
- The test files that were split by capability, each under its folder's `tests/`.
- In `drawing/table.rs` and `tables/table_text.rs`, `Node::children()` and `Node::position()` replace branches for a table child that isn't a row.

Result: 99.49% of lines from the unit tests. The processor's 920 run in 0.97 s and the language server's 502 in 1.38 s. The lines left are defensive arms, platform-only branches and the binary's entry point.
