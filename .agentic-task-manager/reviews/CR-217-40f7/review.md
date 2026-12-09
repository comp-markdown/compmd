+++
id = "01a225a9-2833-74e4-9d5c-5efaa3cc40f7"
number = 217
title = "Release the grammars: one tag, prebuilds and wasm, placeholders"
status = "approved"
tasks = ["CMD-478"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-29T04:56:12Z
updated = 2026-11-29T15:16:29Z
+++

The grammars released from `comp-markdown/compmd-grammars`, as settled with the maintainer (2026-11-28): one tag `v<version>` for both grammars, the Node binding prebuilt and the `.wasm` builds shipped, and the placeholders made by the same command as the implementation's.

**In the grammars' repository** (its commits `3af94ee` and `4ef2cc4`, which this range's submodule moves point to):
- `.github/workflows/release.yml`: on a tag `v*`, CI's checks (`ci.yml`, now callable), the prebuilds (prebuildify, N-API) on six runners (macOS arm64 and x64, cross-compiled; Ubuntu 22.04 x64 and arm64, for an older glibc; Windows x64 and arm64), each loaded by the binding's test with the compiled build removed; then `pack` (no `id-token`): the four version fields against the tag, `cargo package`, Lezer's build, the six prebuilds checked, the `.wasm` builds, both tarballs; `stage` (runs nothing of the repository's): `npm stage publish` each, skipping a version npm has; `crate`, in the environment `crates-io`: `cargo publish`, skipping a version the sparse index has. By hand on a branch, a dry run.
- `tree-sitter/package.json`: `build:prebuild`, `prebuilds/**` and the three `.wasm` files in `files`; `lezer/package.json`'s repository URL as npm's provenance writes it (`git+https`).
- README: *Releases*, with the maintainer's steps before the first release (the placeholders, the `crates-io` environment, the tag within 2 days).
- CEL has no package of its own: it ships inside `tree-sitter-compmd` (its bindings export it).

**Here:**
- `cargo make release-placeholders` takes the grammars' packages: `release-origin.ts` says where each package or crate is released from (repository, workflow, folder, keywords, licence), so `tree-sitter-compmd` (npm and crates.io) and `@compmd/lezer` get the grammars' repository as trusted publisher and its `LICENSE`. `placeholderFiles`, `crateFiles` and `trustArgs` take the repository instead of assuming this one.
- `docs/releases.md` decision 10, `docs/editor-support.md` decision 10, RELEASING.md.

Checked: the tools' 84 tests and type check; `release-placeholders --dry-run tree-sitter-compmd @compmd/lezer` against the registries; `cargo package` of the crate; both packages packed; the packed `tree-sitter-compmd` installed in an empty folder with npm 11.21 (which skipped its install script) parsing CompMD and CEL from the prebuild; the grammars' tests.

Not checked: the workflow on GitHub (a dry run, `gh workflow run release.yml --ref <branch>`, once the grammars are pushed); the other five platforms' prebuilds.
