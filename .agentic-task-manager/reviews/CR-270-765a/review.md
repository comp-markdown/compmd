+++
id = "01a23366-ee13-729f-831a-0828b408765a"
number = 270
title = "Licence: Apache 2.0 for the code, and a CLA for contributions"
status = "approved"
tasks = ["CMD-521"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T20:58:33Z
updated = 2026-12-01T21:53:14Z
+++

The code's licence moves from MIT to the Apache License 2.0, from 0.15.0 on; the spec's text stays CC BY 4.0.

## What changed

- **The licence text:** `LICENSE-CODE`, and the `LICENSE` of every crate, npm package, pack and editor package, is the Apache 2.0 text. A `NOTICE` at the root names the project and what keeps its own licence (the markdown-rs fork, MIT).
- **The `license` fields:** every `package.json` (packages, packs, the create-pack templates, the website, the guides' examples, the spikes) and `Cargo.toml` say `Apache-2.0`; so do the LSP's platform packages (`write-platforms.ts`) and the packs tool's placeholders.
- **Where it is said:** the READMEs, `RELEASING.md`, the website's footer and spec page, the editors' SPDX headers and the mason entry, the guides' publishing chapters.
- **Contributions:** `CLA.md` (an individual CLA modelled on Apache's ICLA, which lets the maintainer relicense and assign it) and `CONTRIBUTING.md`. The README says versions before 0.15.0 stay MIT, as published.

## Left as they are

- `deny.toml`'s `MIT` (the allow list for dependencies), third-party mentions, historical design docs, and test fixtures that are a pack's own data (`website/components/test/page.test.ts`).
- **The submodules:** `compmd-index` (README, LICENSE) and `compmd-grammars` (its tree-sitter and lezer packages, which carry MIT third-party notices). They follow in a commit of their own: compmd-grammars needs the maintainer's go to push.

## Checks

`cargo make site` passes. `cargo make ci` didn't pass in one run: twice the website's long-document edit test (`documents.processing.test.ts`, 5.5 s against a 5 s limit) timed out under the full run's load, and once eight of the preview's WebKit tests. Each passes alone (the website's 213 tests, the preview's 18), as do the scripts, the pack versions, and every other package's tests; fmt, clippy, the Rust tests with coverage and the lint passed in the full run. The timeouts touch nothing this change does.

## For the maintainer, outside the code

- Install a CLA bot (CLA Assistant) on the `comp-markdown` organisation, pointing at `CLA.md`.
- Have a lawyer read `CLA.md` before the first outside contribution.
- The licence change lands before 0.15.0 is published.
