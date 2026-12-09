+++
id = "01a25301-3258-7181-a665-bb749e990313"
number = 397
title = "Completion offers paths for a file param"
status = "approved"
tasks = ["CMD-635"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-08T00:15:17Z
updated = 2026-12-08T00:16:26Z
+++

The second half of decision 14, as you chose (A): the preview shows a file as the writer saved it.

- **The server** (`crates/lsp/src/preview/`) records each file it serves under `files/`: its path, size and modified time (`FileStamp`, `FileWatch`). Every 250 ms it checks them. Once a file's size and time have been still for half a second after a change, it sends the page a `files` event with the paths: `{"paths": [...]}`. A file the page never asked for isn't watched.
- **The preview page** (`@compmd/devtools`) turns each path into the URL where the server serves it (`projectFileUrl`, which the page's `<base>` now uses too) and calls the sandbox's new `view.filesChanged(urls)`.
- **The sandbox:**
  - `HostFiles.changed` forgets the answers it kept for those files and tells the pages and frames that listen.
  - In host mode, the page's images and uses ask for their files again.
  - In frame mode, the page frame gets the new protocol message `files-changed {files, images}`, which joins version 7 since version 7 isn't pushed yet.
  - A use frame gets its part again, with its files answered anew, and then `files-changed`.
- **The renderer** (`@compmd/render`): `Page.filesChanged` and `Region.filesChanged` take a `FileChanges`. The images and uses that read a changed file register in `FileReaders` and read it again.
  - An image asks its source with `fresh`. The browser reuses the image it loaded for a URL, so a fresh remote image comes from a fetch with `cache: "reload"`, shown from a `blob:` URL.
  - Both keep what they show until the new file is there.

What to check:
- The half-second wait, and the 250 ms check, as the trade-off between a quick redraw and reading a file mid-save.
- The shape of the protocol message.
- In host mode, the use's box in the host page asks for the file again too and updates its frame. The use reports the same file a second time, which is harmless; the browser test checks that a use of another file isn't asked again.

Tests:
- Rust: a page is told when a file it was served changes; the watch's settling.
- Render: images and uses read again, and a page that no longer shows a file doesn't ask for it.
- Sandbox: unit tests, plus a browser test in Chrome and WebKit, in both modes.
- `cargo make ci` is green.
