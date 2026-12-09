+++
id = "01a21f43-6c1d-762b-8013-748a4cab0ece"
number = 198
title = "The registry of CompMD’s own packs written by the server; its quick fix anywhere on the import’s line"
status = "approved"
tasks = ["CMD-463"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T23:07:22Z
updated = 2026-11-27T23:19:35Z
+++

The registry of CompMD's own packs written by the server, not sent as an edit that Neovim, Helix and Emacs left as an empty file on the disk.

## Design

`docs/language-server.md`, Q4: **Add** writes the change to the disk and says which file (`window/showMessage`); the quick fix is a command of the server's, `compmd.addRegistry`, offered anywhere on the import's line.

## Server

- `add_registry.rs`: the change is the file's new text, written by `write()`; an empty `compmd.config.json` is written whole. No `WorkspaceEdit` any more.
- `server.rs`: **Add** and `compmd.addRegistry` both write it (read from the disk at that moment), show which file or why not, and reload the open documents. The question no longer needs a client that applies edits.
- `own_packs.rs`: the warning runs from the import to the end of its line, instead of a point.
- `registry_fix.rs`: the quick fix is offered for a range on the warning's line, and runs the command.
- `compmd-project`: an empty configuration file is `ProjectError::Empty` ("… is empty: a JSON file holds `{}` at least"), not the JSON reader's message.

## To check

- Is writing on the writer's word right for `package.json` too (its `compmd` object)? An editor with unsaved changes to that file sees it change on the disk.
- The message after writing names the file's full path.
