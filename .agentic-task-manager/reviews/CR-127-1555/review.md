+++
id = "01a20ff0-d4e1-7046-9118-29d1c49a1555"
number = 127
title = "The wireframe pack released by release-packs.yml, as 0.1.1"
status = "approved"
tasks = ["CMD-396"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-24T23:42:51Z
updated = 2026-11-24T23:43:02Z
+++

The wireframe pack's trusted publisher moved from the removed `release-wireframe.yml` to `release-packs.yml`, with its next release.

- `compmd-packs/versions.json`: wireframe 0.1.1; `cargo make release-packs` wrote it into the pack's `package.json` and `index.comp.md`.
- `compmd-packs/wireframe/README.md`: the 0.1.1 entry (CMD-288's own-key lookup: a part or attribute named after what every object inherits is a mistake), the first version staged by `release-packs.yml`.

Done outside the repository by the maintainer: the publisher revoked and set again for `release-packs.yml`; `cargo make release-packs` (run 45509924713, green) staged 0.1.1; `cargo make approve-packs` approved it. npm's `latest` is 0.1.1.
