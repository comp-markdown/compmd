+++
id = "01a21570-be93-71c0-849b-a57dcc002c5a"
number = 162
title = "The Tauri plugin registry proxy"
status = "approved"
tasks = ["CMD-423"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T01:20:40Z
updated = 2026-11-26T04:49:08Z
+++

The Tauri plugin serves `registry/` on its scheme, the proxy of the registries the bundle fetches through the host (tauri-plugin.md decision 11; hosting H1), as the answers on the task settled: the manifest names the registries, and the proxy passes bytes on.

## @compmd/vite

- The manifest gains `registries`, `fetch` and `maxPackSize` when the configuration names registries (`registriesOf`). With several configurations, it names those the one proxy passes on to (`proxiedOf`), as the dev server's proxy does.

## compmd-host

- `Manifest` reads them: `registries`, `fetch` (`FetchedBy`, host by default), `max_pack_size`.
- `registry::Proxy` (the `client` feature): `registryProxy` in Rust. Metadata passes on with each tarball rewritten to `<base>-/tarball/<name>/<version>`; a tarball passes on as its bytes, from its registry's origin only, up to the size cap. A pack no registry is configured for, or that the registry lacks, is 404; a failing registry is 502.
- `Client::metadata` gives the raw answer, which `versions` now reads.

## tauri-plugin-compmd

- `Compmd` builds the proxy from the manifest when `fetch` is host. `respond` answers `/registry/` with it, with `Access-Control-Allow-Origin: *`, since the app's page is on another origin.
- The scheme is asynchronous: `registry/` is answered on a thread of its own, everything else at once.
- Its `deny.toml` allows CDLA-Permissive-2.0 too (webpki-roots, as decided). The example app's lock has `url` 2.5.9, which compmd-host's registry feature needs.

## Check

- The proxy's tests against `LocalRegistry`, and the plugin's own tests of the route (on, off with `fetch: direct`, off without registries). `cargo make tauri-check` passes, the real-webview runs included. The example app names no registry, so the webview runs don't fetch through the proxy.
- Not in scope, as answered: keeping what passes through in the store at `packs/<place>`.
- Docs: tauri-plugin.md decision 11 and the built list, hosting.md's manifest, and the READMEs.
