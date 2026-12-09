+++
id = "01a20e82-ad19-722e-b416-45bc02c0773e"
number = 113
title = "One source for tool versions: tools/versions.yml (and 523edd4: shared configs)"
status = "approved"
tasks = ["CMD-307"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T17:02:54Z
updated = 2026-11-24T17:41:41Z
+++

Audit R12, I8's tool versions and A12's cheaper half. The task is in two commits. This review's range is 56942e1 only, because commits of other tasks came between the two; `git show 523edd4` has the first.

- **523edd4 (from earlier):**
  - the root `tsconfig.base.json` and `eslint.shared.js` (`lintConfig`), with every package and the website on them;
  - `compmd-packs/*` lint with eslint;
  - `src/shapes.test.ts` checks the WebAssembly binding's results against `index.ts`'s types.
- **56942e1 (now):** one source for the tool versions, `tools/versions.yml`, the name you chose.

## tools/versions.yml
- The cargo tools and the wasm-bindgen CLI, by the names they are installed by, one `name: "version"` a line: `cargo-make`, `cargo-deny`, `cargo-llvm-cov`, `wasm-bindgen`.
- pnpm and Node stay in `package.json`'s `devEngines`, which both readers read too.
- The `wasm-bindgen` crate pin in `Cargo.toml` must still match. A comment says so.

## Readers
- **`.github/actions/setup` (the CI change you approved):** a first step, `versions`, turns the file into install-action's list (`cargo-make@0.37.24,…`). It also reads pnpm's and Node's versions from `devEngines` with `jq`, which the runner has. The later steps use those outputs, so no version is written in the action any more.
- **`tools/linux-ci/Dockerfile`:**
  - It copies `tools/versions.yml` and `package.json` in, after the apt layer, so a version change doesn't install the system packages again.
  - pnpm's version comes from `devEngines`, read with `node`.
  - The cargo tools' versions come from `versions.yml`.
  - `RUST` and `NODE` stay as `ARG`s: the toolchain is `rust-toolchain.toml`'s, and `NODE` is the exact release of devEngines' Node 24 that the runner had.
- **`cargo make linux`** builds from the repository's root (`--file tools/linux-ci/Dockerfile .`), so the container can copy the two files. BuildKit sends only what `COPY` names.
- The README and `docs/ci.md` (decision 4) point to the file.

## Not checked here
- The setup action runs only on GitHub.
- The container build needs Docker, which isn't running on this machine.

The first push, or a `cargo make linux` run with Docker started, checks both.
