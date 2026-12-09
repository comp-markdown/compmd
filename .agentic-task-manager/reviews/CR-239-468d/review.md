+++
id = "01a22e3e-7257-7369-be71-88c7b165468d"
number = 239
title = "The editors preview shows the origin dialog"
status = "approved"
tasks = ["CMD-492"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-30T20:56:14Z
updated = 2026-11-30T23:58:51Z
+++

The editors' preview page mounted the preview on `document.body`, which `mountPreview` gives a shadow root. The sandbox puts its dialog asking about a data origin in the body, where a light-DOM child of a host with a shadow root isn't shown, so remote data never loaded there.

## What to check

- `npm-packages/devtools/preview/index.html` and `src/main.ts`: the preview in a `<div id="preview">` of its own, full height, as `compmd-pack dev`'s page has it (CMD-491).
- `mountPreview`'s TSDoc and the `@compmd/devtools` README: give it an element of its own, not the body, and why.

## Tests

The preview's page test, in Chrome and WebKit: a document importing data from an origin not allowed shows the dialog; Allow loads it (the origin played by the test with `page.route`, no network), and the page shows what it read. All 16 of the preview's tests pass.
