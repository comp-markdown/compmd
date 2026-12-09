+++
id = "01a24e15-d733-71f7-863b-d4f26da513aa"
number = 360
title = "RELEASING.md: no release tag while a pack waits"
status = "approved"
tasks = ["CMD-609"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T01:19:43Z
updated = 2026-12-07T04:53:10Z
+++

RELEASING.md's *Prepare* for a `v<version>` release gains a step: no tag while `cargo make release-packs --dry-run` lists a pack whose version npm doesn't have. The tag doesn't publish the packs, which have versions of their own. Seven packs waited unreleased through 0.17.0 (graphviz, jq and qr-code new; figure, mermaid, timeline and wireframe bumped), so the index and the website were without them. CMD-607 releases them.
