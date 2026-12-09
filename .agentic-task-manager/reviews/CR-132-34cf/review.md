+++
id = "01a21078-6d2f-76fc-a157-31e790f834cf"
number = 132
title = "Release 0.11.0"
status = "approved"
tasks = ["CMD-407"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T02:10:57Z
updated = 2026-11-25T02:27:11Z
+++

The release 0.11.0, now on npm and crates.io.

- **2ca66f4:** `compmd::SPEC_VERSION` and `@compmd/processor`'s `SPEC_VERSION` are `1.0-draft.20` (cut with 12d9618), and the READMEs' "implements" lines say so. The 0.11.0 entries: new for the `compmd` crate, `compmd-pack`, `compmd-host`, the Tauri plugin, `@compmd/processor`, devtools, Vite and `@compmd/pack`; the rest added to the entries render, sandbox, registry and blog already had; host-js and create-blog were complete. Each lists what breaks, and for whom.
- **d3123e2:** 0.11.0 in the 11 `package.json`s, the workspace's `[workspace.dependencies]`, the four crates and `Cargo.lock`; **aa130f0:** the Tauri lockfiles. Only CompMD's own crates moved in the lockfiles.

Checked: `cargo make ci` and `cargo make tauri-check` locally; on `main` at aa130f0, CI, Pages and Tauri green; the release's dry run (run 45523988790) ran `npm publish --dry-run` for all 11 packages in order and staged nothing, the first full run of CMD-302's split. The tag's run (45526979534) staged the 11, approved by the maintainer, and published the crates after the `crates-io` approval: `latest` is 0.11.0 for `@compmd/render` and `@compmd/create-blog`, nothing is left staged, and `cargo search compmd` gives 0.11.0 for `compmd`, `compmd-pack`, `compmd-host` and `tauri-plugin-compmd` (`compmd-markdown` stays 0.2.0).
