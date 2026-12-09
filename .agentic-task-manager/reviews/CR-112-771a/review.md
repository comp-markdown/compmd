+++
id = "01a20e6d-b2ff-7613-bcf3-43e5cf50771a"
number = 112
title = "Docs and manifests: tracing spans and proptest laws (and 75e6960)"
status = "approved"
tasks = ["CMD-306"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T16:39:59Z
updated = 2026-11-24T16:58:25Z
+++

Audit I2, I3 (docs part), I7 and the smaller drift. The task is in two commits. This review's range is abf197d only, because commits of other tasks came between the two; `git show 75e6960` has the first.

- **75e6960 (from earlier):**
  - `[workspace.dependencies]` (one `wasm-bindgen`), `rust-version` in every crate, and `include` lists.
  - One public type per file: the host's manifest and store, and pack-types' integrity.
  - The docs: ci, hosting, tauri-plugin, svelte, the website README, and the WebAssembly binding's `sources`.
  - One `messageOf` per package.
- **abf197d (now):** `tracing` and `proptest` added to the code, as you decided. `docs/code/rust.md` keeps both rules.

## tracing
- `tracing` 0.1.44, with only `std` (no attributes macros), in `[workspace.dependencies]`, used by `compmd` and `compmd-host`. MIT; cargo-deny passes, for the workspace and the Tauri plugin.
- **Processor:** each stage is a span `compmd` with `stage` (`parse`, `resolve`, `validate`, `load`, `expand`), and ends with an event of the number of diagnostics it found. It is one helper, `Processor::stage`, around `then`; the steps back to an earlier state don't get one.
- **Host:**
  - `respond` is a span `compmd_host::respond` with the path, with an event of the status it answered.
  - `FolderStore::keep` is a span `compmd_host::keep` with the release, with a warning when the release isn't kept.
- No subscriber is installed anywhere, as the rule says. Both READMEs say what the spans are.
- `tests/tracing.rs` records what a host's subscriber sees, with a small hand-written `Subscriber`, so there is no `tracing-subscriber` dependency. It checks the five stages in order, and the F014 counted in `validate`.

## proptest
- `proptest` 1.12.0, `std` only, as a dev-dependency of `compmd` and `compmd-pack`.
- **`FilePath::join`'s laws:**
  - what it names is always a path of the pack;
  - plain names go under the file's folder;
  - one level up too many leaves the pack;
  - `name/../rest` is `rest`;
  - a name with `\`, `:` or NUL never joins.
- **`double_text`'s laws, the CEL number writer:**
  - it reads back as the same double (`-0` as `0`, as JavaScript writes it);
  - it has an exponent exactly outside 1e-6 to 1e21;
  - its digits are Rust's shortest round-trip digits.

## Locks
The Tauri plugin's and its example app's `Cargo.lock` now have `tracing`, which their `--locked` builds need.
