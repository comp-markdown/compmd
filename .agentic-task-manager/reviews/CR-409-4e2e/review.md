+++
id = "01a25838-8c2e-7301-940f-bc57cac34e2e"
number = 409
title = "before-after: images in a component, as file params"
status = "approved"
tasks = ["CMD-266"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-09T00:33:50Z
updated = 2026-12-09T09:53:33Z
+++

As decided before the loop: no new design. A code component's images are `file` params with `accept: [image/*]`, and the first one built on them is a new pack, `@comp-markdown/before-after` 0.1.0.

**To check:**
- `docs/component-files.md`, *Images in a component written in code*: what the model gives (the images the writer named, under the images' rules) and leaves out (a slot's images). `docs/first-components.md` closes G1.
- `compmd-packs/before-after/src/before-after.ts`: two `img`s from `blob:` URLs (revoked when the drawing goes), the after one clipped at the divider (`clip-path: inset(0 0 0 X%)`), and an unseen `input type=range` over the whole picture that moves it: pointer, click and arrow keys, named for screen readers. `start` sets where the divider starts. On paper, the two side by side (an adopted print stylesheet, as music-abc's).
- The name: `before-after` for the pack and its component.
- The demo's pictures are two SVGs of a harbour wall, cracked and rebuilt (`images/`). `preview.png` was taken with `tools/packs/take-previews.ts`.

**Tests:** 6 unit tests in happy-dom (the clip, the range, the URLs revoked, an unreadable file failing by name); 8 page tests in Chrome and WebKit (both images from the host's files, the divider's start, the arrow keys, the missing file's fallback in the page and its W133, print side by side). Lint and `cargo make pack-versions` pass.

The pack is new, so it is named in `compmd-packs/unreleased.json` and the workspace. Its release is CMD-651 (with the placeholder step).
