+++
id = "01a20be3-2ddf-72bf-b326-97f45fb4ebc2"
number = 101
title = "Rust and JavaScript serve a bundle the same way"
status = "approved"
tasks = ["CMD-296"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T04:49:27Z
updated = 2026-11-24T16:55:03Z
+++

Closes the host findings B12, B13, I2, R1, R3 and S4-host: Rust and JavaScript serve a bundle the same way.

- **Decoding (`route.rs`):** each path segment is percent-decoded before it becomes a `FilePath`, so `my%20chart.js` is served. A bad escape, bytes that aren't UTF-8, and a `/` an escape would add (`..%2F`) are refused, and a decoded `..` is refused as a written one is. `@compmd/host` routes through the same Rust, so both get it. Shared cases: an encoded name (a new fixture, `my chart.js`), `..%2Fsecret.txt` and a bad escape. Rust-only cases: `%2e%2e` and `%ff`, which a URL parser resolves or keeps before a Fetch handler sees them.
- **`folderBundle` (`node.ts`):** reads the manifest through a new binding, `manifest(text)`, which is `Manifest::parse`, so a manifest of another format, or with a hash or a name that isn't one, is refused, saying why.
- **`respond` (JS):** a WebAssembly load that fails is cleared, so the next request tries again.
- **`embedded()` (plugin):** panics with why a bundle can't be served, as `init`'s other build mistakes do, instead of dropping it to `None`.
- **No-bundle refusal (plugin):** answered with `compmd_host::refused` (now public), so it has the contract's refusal headers.
- **One `pack_file`:** `Bundle::pack_file_or(store, place)`, "the bundle's, then the store's", used by `respond` and `HostPacks`. The JavaScript `respond` keeps its own, since it reads JS objects.
- **`Files`:** `pub(crate)`. It reads a path as given; only `Bundle` reads through it.
- **`Place` (JS):** one shape, the processor's `{ pack, version, path }`. The binding's pack answer carries the `Place` flattened. Breaking for `Bundle.packFile` and `Store.file` implementations, written in the README's 0.11.0 note.
- Not tested: the JS load retry, since Node's `initSync` loads the module before any request. `crates/tauri/src/frames/tests.rs` belongs to no module and is never compiled; I left it as it is.
