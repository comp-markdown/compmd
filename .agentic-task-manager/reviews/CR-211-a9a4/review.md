+++
id = "01a224a1-e690-70b1-8247-8d451bf3a9a4"
number = 211
title = "Release: the preview in the binaries and the crate"
status = "approved"
tasks = ["CMD-474"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-29T00:08:39Z
updated = 2026-11-29T00:10:12Z
+++

The 0.12.0 release's crates dry run refused `compmd-lsp`: its `include` has `/preview/**`, which git ignores, so cargo counted the preview's 125 files as uncommitted. Behind it, the `lsp` jobs built all six binaries without the preview (`build.rs`: "this server has none"), and the `crates` job would have published the crate without it too. Only `build` had one, from `cargo make ci`.

- `release.yml`: a `preview` job (no write permission, no `id-token`) builds it once with `pnpm --filter @compmd/lsp-preview... build` and uploads `crates/lsp/preview` as `lsp-preview`. The `lsp` matrix needs it and downloads it before `cargo build`; the `crates` job downloads it before publishing. A missing artifact fails the download.
- `publish-crates.sh`: `compmd-lsp` with `--allow-dirty`, in the dry run and the publish, as `tauri-plugin-compmd` was with its frames (538f443e).
- `docs/releases.md`, decision 9: the preview built once, in the binaries and the crate.

Checked locally: `cargo package -p compmd-lsp --list --allow-dirty` lists the preview's files with the sources, and `.github/scripts/publish-crates.sh --dry-run` passes for every crate. The preview is about 3 MB compressed, under crates.io's 10 MB. The new jobs run only in a release; a dry run (`gh workflow run release.yml`) tries the `preview` and `lsp` jobs before a tag, though not `crates`.

To check: that the binaries and the crate now get the same preview, and that `--allow-dirty` on `compmd-lsp` alone is narrow enough on a fresh checkout.
