+++
id = "01a20e24-17fd-7037-9cb4-10a98c23ceeb"
number = 108
title = "Host: a stored release written whole"
status = "approved"
tasks = ["CMD-295"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T15:19:36Z
updated = 2026-11-24T16:54:46Z
+++

Audit S20, the write part. As you decided, verifying a release is split out into CMD-397, which waits on H1.

## What changed (`crates/host/src/folder_store.rs`)
- `keep` writes the release whole into a hidden folder beside it: its files first, then `release.json`. That folder is named `.<name>@<version>.partial-<pid>-<n>`, and `releases()` never lists it.
- Then `replace` puts it in place. A folder can't be renamed over another, so the kept release is first moved aside to `.….old-…`. The new one is renamed into place, and the old one is removed.
  - If the new one can't take its place, the old one is put back.
  - Between the two renames there is no release, so a reader gets "none", never half of one.
- If writing fails, the hidden folder is removed and the kept release is untouched.
- `file()` serves a file only from a folder that has `release.json`.
- The crate README says what `keep` now does.

## Tests
- A keep that fails halfway leaves the release kept before, and nothing beside it. To make a keep fail halfway, the test writes `a` as a file, then `a/b.js`.
- A first keep that fails halfway leaves no release.
- A release that can't take its place puts the kept one back.
- A folder without `release.json` serves nothing.
