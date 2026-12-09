+++
id = "01a25199-f49d-71b4-9541-a29a5e4f70f6"
number = 389
title = "Design: a component's files"
status = "approved"
tasks = ["CMD-631"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T17:42:53Z
updated = 2026-12-07T17:56:28Z
+++

The design for option B: a param that names a file, resolved as a destination and delivered to the component as images are. It unblocks CMD-330 (Guitar Pro files) and CMD-628 to 630 (embed-file, embed-pdf, embed-page).

To check:
- **Terms:** a file param (`file`), a page param (`url`), the file value (a web platform `File`), and the use's files.
- **Decisions 1 to 16**, in particular:
  - the tree's `destination` mark (3);
  - the host fetching and the frame getting only its use's files (4, 6);
  - remote files asked about as images are (5);
  - the fallback with a warning when a file can't be had (7);
  - the 25 MB cap (8) and `accept` (9);
  - `open(param)` for downloads (10);
  - `url` sharing resolution and consent but leaving its frame to CMD-332 (15).
- **The table:** what each waiting component declares and reads.
- **Gaps**, listed up front.
- **Open questions 1 to 4:** what "Mermaid diagrams" means; the cap; whether `url` goes into this spec change; whether a processor should warn about a missing local file.

Once approved, the spec change, its changelog entry and conformance cases become tasks of their own.
