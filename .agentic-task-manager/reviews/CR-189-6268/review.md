+++
id = "01a21c62-aeb4-7043-9d62-77fc32dd6268"
number = 189
title = "Completion of links: files, anchors and reference labels"
status = "approved"
tasks = ["CMD-452"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T09:42:39Z
updated = 2026-11-27T17:18:13Z
+++

Task 2 of [links and headings](docs/language-server.md#links-and-headings) (decision 15, Q12): completion of links, on CMD-443's project index.

## What to look at

- **`links/typed_link.rs`**: what is being typed, read from the line before the cursor (a link that isn't finished has no node in the parse tree): a target after `](` or in a reference definition (`[label]: `, at most three spaces before it), a label after `[text][`. A title after the target (`](a.md "…`) or a closed link isn't one.
- **`links/relative_path.rs`**: a project file as a link from the document writes it, relative to its folder (`../tides.md`), spaces, parentheses, `<`, `>`, `#` and `%` percent-encoded.
- **`features/link_completion.rs`**:
  - a target: the index's files but the document, relative to it;
  - after `#`: the anchors of the file before it (resolved as go to definition resolves it), or the document's own for `#` alone, each with its heading as the detail (`## High water`);
  - a label: the document's definitions' labels, each once, its destination as the detail.
  
  Each replaces what is written of its part, in the client's encoding. A link being typed takes the place of the processor's hint's completions there.
- **Settings:** `links.completion` (`true`), under `links.enabled`. `LinkSettings` reaches the features whole now (`Asked.links`, `Job::Request`), so the next tasks' switches come the same way.
- **Trigger characters:** `(`, `/` and `[` added (`#` was there).
- The server's README.

## Checks

Unit tests for each part, and a protocol test: a link's anchors completed through `textDocument/completion` after the file changed on the disk, and none once `links.completion` is off. `cargo make ci` green: 99.01% of lines, 4 min 4 s.
