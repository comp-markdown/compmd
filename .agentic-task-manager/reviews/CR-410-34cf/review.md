+++
id = "01a2583b-f28b-7325-9ac8-dfc1d93534cf"
number = 410
title = "embed-file: a file attached, with a Download button"
status = "approved"
tasks = ["CMD-628"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-09T00:37:33Z
updated = 2026-12-09T08:18:43Z
+++

A new pack, `@comp-markdown/embed-file` 0.1.0, on the file params' model (`docs/component-files.md`, decisions 8 and 10): `src` declared `{type: file, read: false}`, so the component gets the file's details and never its contents, and the Download button calls `context.open("src")`, which the host turns into a download from where the file is, on the reader's click only.

**To check:**
- `compmd-packs/embed-file/src/embed-file.ts`: the card (a drawn page icon in the text colour, the fallback's text as the title or else the file's name, then name · kind · size), `kindOf` (a word by extension, then by media type family, else the extension in capitals), `sizeText` (decimal units in the box's language, bytes written out), and the print stylesheet that hides the button.
- The demo's files: a small CSV and a TXT in `files/`, and a missing PDF for the fallback.
- The unit tests mount the component with a context of their own, recording `open`: `@compmd/pack/testing`'s `mountForTest` builds its leaf without the tree's destination marks, so `open` never reaches a test there. Worth a follow-up in `@compmd/pack` if more packs offer files.

**Tests:** 6 unit tests in happy-dom; 8 page tests in Chrome and WebKit (the details from the host, Download saving `budget.csv`, the missing file's link and its W133, print without the button). Lint and `cargo make pack-versions` pass.

Named in `compmd-packs/unreleased.json` and the workspace; its release joins CMD-651.
