+++
id = "01a251f0-f90d-75af-a330-07f96ace8663"
number = 394
title = "Design: a use files in the renderer and the sandbox"
status = "approved"
tasks = ["CMD-634"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T19:17:56Z
updated = 2026-12-07T19:21:33Z
+++

The design of CMD-634 before its code: how the renderer and the sandbox get a use's files and give them to it, in both page modes. The spec and component-files.md settle what a component gets; this note settles the protocol, where type and cap are checked, and how `open` is kept to a reader's click.

Please check most:
- **Decision 6:** in host mode a use frame gets its files with `part`, and never asks, so no message lets a use reach another use's file.
- **Decision 9:** `open` is checked in the host's page by its own transient user activation, which a click in a frame gives its ancestors. The gap: a click in another use's frame counts for about a second.
- **A remote file's download** opens it as a link does (the URL shown first), since `download` doesn't apply across origins; a host can give `openFile`.

The code waits for this review.
