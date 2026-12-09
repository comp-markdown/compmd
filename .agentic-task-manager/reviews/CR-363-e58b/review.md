+++
id = "01a24ee4-3af9-7742-aef2-5267f401e58b"
number = 363
title = "CI fails for a pack the pack index doesn't list"
status = "approved"
tasks = ["CMD-608"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T05:05:09Z
updated = 2026-12-07T05:22:06Z
+++

`cargo make ci` fails for a pack the pack index doesn't list, so a finished pack can't be left unpublished. The index's own listing check refuses a pack npm doesn't have, so listed means published.

- `tools/packs/index-listing.ts` (new), `listingErrors`: each pack folder must be either:
  - in `compmd-index/listing.json` as `@comp-markdown/<pack>`, or
  - named in `compmd-packs/unreleased.json` (the form settled with the maintainer).

  A pack in neither fails, its message saying what to do. A pack in both also fails: its first release is out, so its name is left over.
- `tools/packs/versions.ts`: the `pack-versions` check (in `ci`) runs it.
- `compmd-packs/unreleased.json` (new), empty: every pack is listed since CMD-607.
- RELEASING.md's *A new pack*:
  - the rule;
  - the listing step after the first release, which wasn't written down: the entry, the index pushed, the submodule moved with the name taken out of `unreleased.json`.
- `Makefile.toml`: `pack-versions`' description says so.
- **Not checked, on purpose:** whether npm has a listed pack's new version. `release-packs` runs `ci` at the commit it tags, before npm has the version, so such a check would block every pack release. RELEASING.md's step before a release tag covers versions (CMD-609).
- **Tests** (`index-listing.test.ts`): a listed pack passes; an unlisted one fails with its name; one named unreleased passes; one both listed and named fails. `cargo make scripts` passes (102 tests), as does `pack-versions` on the repository.
- **The cycle:** `index-listing.ts` names `compmd-packs` itself rather than importing `PACKS` from `versions.ts`, which imports it.
