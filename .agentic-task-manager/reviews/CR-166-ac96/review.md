+++
id = "01a21683-3e24-75d6-b909-8793c588ac96"
number = 166
title = "The preview server in compmd-lsp"
status = "approved"
tasks = ["CMD-426"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T06:20:29Z
updated = 2026-11-26T06:20:56Z
+++

The preview's server in `compmd-lsp` (editor-support.md decision 8; language-server.md decision 13). It is part 3 of the preview: CMD-30 starts it from the command and feeds it from the document's worker.

## What it does

- `Preview::start(files, store, proxy)` listens on two ports of `127.0.0.1`, both chosen by the system: the page's and the frames'.
  - The page's port serves everything under a random 128-bit token (`getrandom`): `/<token>/`.
  - `Preview::url()` is the address the browser opens.
  - Dropping a `Preview` closes both ports.
- **The `Host` check.** A request whose `Host` isn't exactly `127.0.0.1:<that port>` is refused with 403, on both ports.
- **The page's port** (`page_route.rs`):
  - The page's files, by their type (compmd-host's `content_type`). `index.html` gets the script with the frames' origin (`globalThis.__COMPMD__`, as the Tauri plugin gives it).
  - `events`, as server-sent events (`events.rs`). Each page's stream is written to its connection and flushed after each event, rather than going through `tiny_http`'s chunked response, which may buffer. A page that connects late gets the last change first. A page that's gone is dropped at the next event.
  - `request.json`: 503 until `set_request` gives it.
  - `registry/`: `registry::Proxy`'s answer, on a thread of its own, or 404 when the configuration names no registry.
  - Methods other than GET are refused with 405.
- **The frames' port** serves `compmd-host`'s `respond`: the bundle, then the `Store` for the project's packs.
- **Updates:** `change(text, line)` sends a `change` event. `set_request` sends `reload` when the request changes.
- **`build.rs`** embeds `preview/page/` and `preview/compmd/` with their paths in each: the bundle through `Bundle::embedded`, with nothing copied. Without them, Cargo prints a warning, and `PreviewFiles::embedded()` is `None`.
- `Cargo.toml`:
  - `tiny_http` 0.12.0, as the design named. Its new dependencies are `ascii`, `chunked_transfer` and `httpdate`.
  - `getrandom` 0.4.3, already in the tree.
  - `http` from the workspace.
  - `include` now has `build.rs` and `preview/`, which a published crate needs.

## One change to the plan, within your answer b

The page now gets the pack files the server's processor read in `request.json`, beside the files it read. `registry/` is the proxy of the configuration's registries, for a pack the request doesn't hold yet. That way the project's packs never have to be made into tarballs. Decision 8 says so, and so do the preview app's `main.ts` and CMD-30's description. CMD-30 gets the wiring: the store over the project's packs, the recording `Files` and `Packs` behind `request.json`, and `change` on each edit.

Until CMD-30 uses it, the module carries `#[expect(dead_code)]`, which names CMD-30.

## Check

- Tests over HTTP on `127.0.0.1` (`preview/tests.rs`):
  - the page under its token, with the frames' origin, its file types, 404s and 405;
  - the `Host` check on both ports;
  - the frames by the contract, with its headers;
  - `request.json` before and after it is set;
  - the events, and a `reload` only when the request changes;
  - `registry/` passing on to the local registry, with the tarballs' URLs rewritten to the proxy's and a tarball fetched.
- Unit tests of the routes, the origin script, the token, the events and the embedded files.
- `cargo make --time-summary ci` passes, in 281 s.
