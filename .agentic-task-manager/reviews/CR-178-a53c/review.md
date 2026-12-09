+++
id = "01a21aab-3747-7050-8a20-de9d8c74a53c"
number = 178
title = "A heading’s anchor on the expanded tree (a spec change)"
status = "approved"
tasks = ["CMD-438"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T01:42:38Z
updated = 2026-11-27T06:44:12Z
+++

Round 2: a fix to round 1's example prefix (3c6e642); everything else as in round 1.

Round 1 gave every `#` link in an example the example's prefix, which broke the link-card pack's page tests: its demo's examples link to `#canal`, a target outside the example. Now a link takes the prefix only when the example has a heading with that anchor; a link to the page's heading, a passage or anything else stays as written. The renderer gathers each root's anchors with its footnotes and links (`notesOf`, `anchorsFrom`), and draws a block's `#` links again when its example's anchors change. Tests: an example's link to `#canal` and to a passage kept; a heading that comes later, with a percent-encoded link to it.

`cargo make ci` green (packages 200 s, coverage 79 s); `cargo make site` next, for the spec change.
