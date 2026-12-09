+++
id = "01a21034-024f-773c-ac88-6978609785ba"
number = 131
title = "npm staged by a job that only stages"
status = "approved"
tasks = ["CMD-302"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T00:56:13Z
updated = 2026-11-25T00:56:17Z
+++

Audit S25, the npm part of B25, and R12: npm is staged by a job that only stages.

- **`release.yml`:** a `build` job without `id-token` (the version check, the spec checks, `cargo make ci`, the crates dry run, packing) uploads the tarballs with `order`, the order to stage them in; a `stage` job with `id-token: write` checks nothing out, installs nothing but npm 11.21.1 on the Node `build` reads from `devEngines`, uses no cache, downloads the tarballs and stages them. `crates` follows `stage`, on a tag only.
- **"Already on npm"** is `npm view <name>@<version> version` printing that version, not its exit status.
- **One package list**, `PACKAGES`, in dependency order, read by the version check, the packing and (through `order`) the staging.
- **A dry run:** `workflow_dispatch` runs the same checks and packing with the version of `npm-packages/render/package.json`, then `npm publish --dry-run` in place of staging, and no `crates` job.
- **`release-packs.yml`:** the same two jobs, and `./.github/actions/webkit` in place of its own WebKit install. (The two pack workflows the task names were already merged into it.)
- `upload-artifact` v7.0.2 and `download-artifact` v8.0.2 pinned by commit, both released 2026-10-07.
- **RELEASING.md** says how the jobs are split and how to run the dry run; `docs/releases.md` records it.

Checked on GitHub: the dry run on `main` (run 45520734362) ran the Tauri check and the `build` job up to the check that `SPEC_VERSION` names the spec's revision, which fails as it should until the release sets it (CMD-407, step 1); nothing was staged, and `crates` was skipped. Packing, the artifact and the `stage` job are first exercised by CMD-407's dry run, at 0.11.0, which npm doesn't have, so it also runs `npm publish --dry-run`. Not checked: actionlint (not installed). `cargo make ci` green.
