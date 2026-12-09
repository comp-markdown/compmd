+++
id = "01a21032-8333-73d4-ba03-0fef4f854148"
number = 130
title = "The site checked on pull requests, and deployed from main only"
status = "approved"
tasks = ["CMD-303"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T00:54:35Z
updated = 2026-11-25T00:54:43Z
+++

Audit B21, B22, B23 and I8, as decided with the maintainer: the site follows `main`, never a tag.

- **`pages.yml`:** the paths the site is built from, with those it missed (`sandbox`, `devtools`, `vite`, `registry`, `crates/pack-types`, the companion spec, `conformance/`), written once as a YAML anchor; a `pull_request` trigger on the same paths whose run builds and checks the site, with `deploy` skipped (`if: github.event_name != 'pull_request'`) and a concurrency group of its own that a newer push cancels; no tag trigger, since a released spec's tag is pushed with its commit on `main`, whose run fetches every tag.
- **`tauri.yml`:** the paths it missed (`wasm`, `host-js`, `pack`, the fork, `Cargo.lock`, `rust-toolchain.toml`), written once.
- **The documents:** `docs/releases.md` (decision 7 rewritten: the site follows `main`, its snippets are `main`'s, its install line names no version; decision 1 and step 3), `website/docs/design.md` (decision 2), `website/README.md`, `docs/ci.md` (decision 11) and RELEASING.md now agree with the workflow.

Checked on GitHub: the push of 12d9618 ran Pages on `main`; test pull request #7, a one-line change to the sandbox's README, ran Pages' `build` (green) with `deploy` skipped (run 45520834251), and the Tauri check; the PR is closed and its branch deleted. `cargo make ci` and `cargo make site` green.
