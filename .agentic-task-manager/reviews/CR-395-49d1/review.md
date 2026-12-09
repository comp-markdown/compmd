+++
id = "01a25242-19d1-776f-947d-408f989e49d1"
number = 395
title = "A use’s files in the renderer and the sandbox"
status = "approved"
tasks = ["CMD-634"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T20:46:33Z
updated = 2026-12-07T20:50:19Z
+++

Builds docs/files-in-the-sandbox.md (approved in CR-394): a use's `file` and `url` params get their files from the host's page, in both page modes.

The task's commits are faaed663 and 5a362e50. The four commits between them change only the QR codes post (CMD-617), already approved in CR-392. `cargo make ci` is green.

## What to check

- **render:** `FileSource` and the waiting fallback in `component.ts` (`askFiles`, `filesFallback`, `retry`); the refused file's button (`files-refused.ts`); `MountContext.open`; `fallbackMessage`, moved here so a page frame words W133 as the host's page does; `Region.imagesAllowed`.
- **sandbox:** `HostFiles` (host schemes, registry packs, the view's folder, then a fetch under the image gate; type, `accept`, the cap read as a stream, details by `HEAD`); `offerFile` and the click check (`navigator.userActivation.isActive`); `OriginRequests`, the minute's limit, now shared by images and files.
- **Protocol version 7:** `file`/`file-given` (page frame, checked against `sentFiles` by `fileKeyOf`), `part.files` (use frame), `open`, `allow-origin` and `images-allowed` for a use frame, the reason `file`. Schema and docs/sandbox-protocol.md updated.
- **Settled during the build** (now in the note, decision 3): host mode asks in the host's page before it frames a use, so the refused button is there. A use in a permissive frame's slot asks from its frame; once allowed, H sends the part again, then `images-allowed`.

## Tests

- Unit: `host-files`, `file-types`, `file-offer`, `file-param-in`/`fileKeyOf`, the ends' `file`/`file-given`/`open`, the schema, `fallbackMessage`, render's `component-files`.
- Browser, Chrome and WebKit, `test/files.test.ts`, both modes: a host-given, served and `read: false` file; W133 for `type` and `too-large`; a remote file refused, then allowed and drawn; `open` through `openFile`; a download without it (host mode); the permissive-slot re-ask.
- Not in a browser test: a page frame asking for a file it wasn't sent (the check is `files.has(fileKeyOf(param))` in `pages.ts`).

## Gaps, in the note

- An optional file param with no value reaches the component as `undefined`, not `null`: the renderer has the tree's marks, not the declaration.
