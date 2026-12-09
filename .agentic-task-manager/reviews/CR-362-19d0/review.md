+++
id = "01a24edc-7a5f-76f9-82d9-c3aaff5019d0"
number = 362
title = "The seven waiting packs released and listed"
status = "approved"
tasks = ["CMD-607"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T04:56:41Z
updated = 2026-12-07T05:03:36Z
+++

Seven pack releases that had waited are out, and the pack index lists every pack in `compmd-packs/versions.json` at its version.

- **New packs:** graphviz, jq and qr-code have their first versions, 0.1.0. Their placeholders were made with trusted publishers, then every `0.0.0` and `0.0.0-stage` deprecated. The dry run of `deprecate-placeholders` finds none left.
- **New versions:** figure 0.4.0, mermaid 0.4.1, timeline 0.3.1 and wireframe 0.4.1, from `release-packs.yml` run 47731300103, approved with `approve-packs`.
- **The listing:** index commit 817f687 (pushed) adds the three new packs to `listing.json`, in name order, listed 2026-12-07 by `comp-markdown`. This range moves the submodule to it.
- **Checked:**
  - `https://index.compmd.dev/v1/packs.json` (generated 2026-12-07T02:26) lists all seven at their versions, with their categories: graphviz in diagrams, jq in data, qr-code in media;
  - the built-ins are at 0.17.0 with theirs (CMD-605).

What keeps this from happening again: CMD-609 (no release tag while a pack waits) and CMD-610 (a pack task is done once released), both approved, and CMD-608 (CI fails for an unlisted pack), next.
