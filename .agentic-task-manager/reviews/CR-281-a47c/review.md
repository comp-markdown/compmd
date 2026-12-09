+++
id = "01a2377b-c721-70fe-8697-dc6bdeb3a47c"
number = 281
title = "The index builder"
status = "approved"
tasks = ["CMD-505"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T15:59:48Z
updated = 2026-12-02T16:51:59Z
+++

I6 of the pack index: the builder, in `comp-markdown/index` (`builder/`, commit `14e28fe` there, pushed; this repository's commit moves the submodule to it).

- **In:** `listing.json`, the index as written so far under `site/v1`, npm's full metadata of each listed pack (versions, publish times, deprecations).
- **Each listed version without an entry:** fetched and checked by `@compmd/registry`'s `resolvePacks` (its tarball against its integrity, the 10 MB cap, unpacked by the registry rules), with the packs its document imports; its document processed strictly (an F diagnostic: no entry); the entry of section 6.4 from its `package.json` (both forms of `compmd`), its exported components (its own definitions and those it re-exports from its files, with kind and language), fonts, README, demo (the demo and every file it or its `compmd` examples read in the pack) and picture (PNG, WebP or JPEG within 200 KB, else left out with a note). The demo's files and the picture are written beside the entry.
- **Withdrawn:** the entries of a pack in `withdrawn` or no longer listed, and of a version npm deprecated or no longer has, gain `{reason, at}` and stay; a deprecated version gets no entry.
- **Every run:** `packs.json` and `names.json` again, empty lists when nothing is listed; a Markdown report (built, couldn't build and why, left out, withdrawn) for the workflow's summary.

Tests: 10, with node's test runner, against a registry served from the test with tarballs made as `npm pack` makes them; `npm run lint` is clean. A run against npm into a scratch folder built 42 entries, every published version of the 16 packs, and `names.json` lists all 17 components.

For the reviewer: each run reports the placeholders (`0.0.0` and `0.0.0-stage` of each pack, 31 of them) as having no `compmd` field, as the design says (retried each run). Deprecating the placeholders, as RELEASING.md says once a pack's first version is out, makes the builder skip them. The built-ins' entries are CMD-506; publishing is CMD-507.
