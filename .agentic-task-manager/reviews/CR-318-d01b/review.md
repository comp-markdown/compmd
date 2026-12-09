+++
id = "01a243b5-aa92-7080-bf7c-0278ba1ad01b"
number = 318
title = "An empty heading’s document symbol has a name"
status = "approved"
tasks = ["CMD-549"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T00:58:28Z
updated = 2026-12-05T01:22:12Z
+++

An empty heading's symbol has a name.

Found in VS Code: typing a document's first heading, the line is `#` with no text yet; the server named its symbol `""`, which LSP doesn't allow, and VS Code dropped the outline with *name must not be falsy*.

- `symbols.rs`: a heading whose text is empty or blank is named by its markers (`#`, `##`, …) in the document's outline.
- `workspace_symbols.rs`: such a heading is no workspace symbol (nothing to find it by, and the same rule on its name).
- A test for each.

Released with the server's next version; the extension gets it with the `compmdLsp` it then names.
