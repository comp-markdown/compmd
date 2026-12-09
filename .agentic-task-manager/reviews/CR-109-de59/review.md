+++
id = "01a20e29-3ef9-752f-8523-ec5ffc11de59"
number = 109
title = "Build checks: deny for the Tauri plugin (and 1b4e238: locked builds, licences, tools type-checked)"
status = "approved"
tasks = ["CMD-304"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T15:25:13Z
updated = 2026-11-24T16:56:12Z
+++

Audit S30, B24 and B27. The task is in two commits. This review's range is ee416df only, because commits of other tasks came between the two; `git show 1b4e238` has the first.
- **1b4e238** (from earlier): `--locked` on clippy, coverage, the docs and the WebAssembly builds; a `LICENSE` in each published crate, which `cargo package --list` shows; `tools/` type-checked in the `scripts` task; and the plugin's lock moved to `cookie` 0.18.3 and `url` 2.5.9 (RUSTSEC-2026-0594 and -0592).
- **ee416df** (now): cargo-deny over the Tauri plugin, as you decided.

## The deny check (ee416df)
- New `crates/tauri/deny.toml`. It has the root's licences, sources and wildcard rule.
  - MPL-2.0 is allowed only as `exceptions` for the five crates Tauri brings in under it: cssparser, cssparser-macros, dtoa-short, selectors and option-ext. Each has a comment saying where it comes from. A new MPL crate fails the check until it is decided.
  - RUSTSEC-2024-0370 (`proc-macro-error`) is ignored, with the reason beside it: it comes through Tauri's GTK on Linux (gtk-rs 0.18), with no upgrade. It should be removed once Tauri moves to gtk4.
  - `multiple-versions` is `allow` there, since Tauri's tree has many duplicates we can't change. The root keeps `warn`.
- `cargo deny --manifest-path crates/tauri/Cargo.toml check` is the last step of `tauri-plugin`, which `tauri-check` runs. It finds the plugin's `deny.toml` beside its manifest. It passes, and the root config would refuse MPL-2.0, which shows it reads the plugin's own.
- The plugin's `include` leaves `deny.toml` out of the published crate.
- `docs/ci.md` (decision 13) says what the check allows and why.
