+++
id = "01a234cf-4cff-7725-a5fb-249dec3334ac"
number = 276
title = "Release 0.15.0, with the spec draft 26"
status = "approved"
tasks = ["CMD-525"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T03:32:10Z
updated = 2026-12-02T03:33:17Z
+++

Release 0.15.0, with the spec's draft 26.

- `f020440c spec: 1.0-draft.26`: the revision cut by `cargo make spec-revision`, tagged `spec-v1.0-draft.26`.
- `12f4e2e1`: `SPEC_VERSION` at draft 26 in `crates/processor/src/lib.rs` and `npm-packages/wasm/src/index.ts`; the 0.15.0 entries of the packages' READMEs (host object types, `objectTypes`, `editor.objectTypes`, the Apache 2.0 licence) and the packs' newest notes (the licence).

Checks: `cargo make ci` and `cargo make site` green on macOS. `cargo make linux` ran its Rust part green; its browser tests timed out under emulation on different tests each run, and each failing package passed alone, except the website's, which timed out again. On GitHub, CI's `ci` job, Pages and Tauri passed; the `links` job fails on `https://index.compmd.dev/v1/` until the index has content, as the maintainer decided.

Released: the tag `v0.15.0` ran `release.yml` (Tauri re-run once after a package-mirror timeout); crates and npm packages at 0.15.0, the GitHub release made. The packs' release was started by the maintainer.

To check: the README entries say what 0.15.0 holds, and nothing in the version bump was missed.
