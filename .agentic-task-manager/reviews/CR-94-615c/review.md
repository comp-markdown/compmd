+++
id = "01a20b98-d92f-75d0-b7a0-1ed6eff0615c"
number = 94
title = "Processing in Rust uses the bundle policy and ambient packs"
status = "approved"
tasks = ["CMD-294"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T03:28:16Z
updated = 2026-11-24T03:37:03Z
+++

Closes audit S19 and A3: a document processed in Rust is held to the bundle's policy and given its ambient packs, as on the page's path.

- `HostPacks::policy()` gives the processor's `Policy` from the manifest's `policy` (the default when there is none; `ManifestError::Policy` when the processor can't read it). `HostPacks::ambient()` gives `Ambient` from the manifest's `ambient`, its uses not reported, as the page's path does with no `reportAmbient`. Both live on `HostPacks`, which exists only under the `processor` feature, so the serving-only build stays free of the processor.
- The Tauri example's `document` command passes them to `resolve_with`. A bundle whose policy can't be read fails the page's call with the message (the command now returns `Result`). `packs()`'s doc, the plugin's README, `docs/tauri-plugin.md`, and the developer's guide's chapters 19 and 20 show `resolve_with` with them.
- Tests (`packs.rs`): a bundle that denies `@kit/old` gives `F026 `@kit/old@1.0.0` is denied here: a flaw found in 1.x; the import is dropped`, the processor's own message, the same the page's path gives; an ambient `@kit/notes` component resolves with no import; a bundle with no policy gets the default, and an unreadable one is an error. `cargo make tauri-check` passes with the example's bundle.
