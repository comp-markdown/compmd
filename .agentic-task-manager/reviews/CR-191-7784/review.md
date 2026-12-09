+++
id = "01a21c7f-a72b-712f-beb6-baf382f57784"
number = 191
title = "Rename of headings, labels and files, with their links"
status = "approved"
tasks = ["CMD-454"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T10:14:17Z
updated = 2026-11-27T17:18:38Z
+++

Task 4 of [links and headings](docs/language-server.md#links-and-headings) (decision 15, Q12): rename of headings, labels and files.

## What to look at

- **`features/rename.rs`** (`textDocument/prepareRename` and `rename`):
  - a heading's text (past an ATX heading's `#`s, before its closing ones) renamed, and every link to its anchor across the project given the new anchor. The new anchor is the processor's for the edited text (`IndexedFile::read`), so a heading of the same text elsewhere gets its `-1` as the spec counts it. An anchor that stays the same edits only the text;
  - a reference's or a definition's label, with every use of it in the document;
  - nothing for a name with a line break, an empty one, or a label with a bracket.
- **`features/file_renames.rs`** (`workspace/willRenameFiles`, files and folders): every indexed file's links to a renamed file given its new path, and a moved file's own relative links written from its new folder. A link from the root stays one, a `./` stays, a link that comes out the same isn't edited, and a file under two roots is edited once. The edits are of the files as they are before the rename (open ones from the editor's text).
- **`links/link_parts.rs`:** where a link's path, fragment and label are written in its text, which the tree doesn't say. A destination written otherwise than the tree has it (with escapes) is left alone.
- **`links/text_span.rs`:** a node's text, and code point offsets as an LSP range.
- **`references.rs`:** `links_reaching`, the links to a heading with their files, which references and rename share.
- **Settings:** `links.rename` (`true`). `LinkSettings` keeps `enabled` and the three switches (`LinkFeatures`, flattened, so the JSON is unchanged): clippy allows three bools a struct, and the rules allow no lint in code.
- **Capabilities:** `renameProvider` with `prepareProvider`, and `workspace.fileOperations.willRename` for `**/*` under `file:`.
- `DocumentRequest::read` reads a place with one helper (`at_position`), which keeps it under clippy's limit of lines.
- The server's README.

## Checks

Unit tests for each part, and a protocol test: the capabilities, prepare and rename of a heading across two files, a file moved, and both answering nothing once `links.rename` is off. `cargo make ci` green: 99.01% of lines, 4 min.
