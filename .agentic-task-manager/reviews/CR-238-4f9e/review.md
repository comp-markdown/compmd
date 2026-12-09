+++
id = "01a22e38-3fa9-7421-b150-1b99889b4f9e"
number = 238
title = "compmd-pack dev on the Developer Tools preview"
status = "approved"
tasks = ["CMD-491"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-30T20:49:27Z
updated = 2026-11-30T23:37:28Z
+++

Round 2: the pack page's `render=both` blocks didn't open (Show code did nothing) and had none of the site's look. Both came from rendering in a shadow root, which the pack page does in host mode and the editors' preview (frame mode) never did. Fixed where they were, so any host gets the fix:

## `@compmd/render`: a page in a shadow root works as in the document

- **Code frame buttons:** their one listener on the document read `event.target`, which for a click in a shadow root is the root's host. It reads the click's composed path now (`code-frame.ts`).
- **An input keeps what the reader types:** it compared itself with `document.activeElement`, the root's host in a shadow root, so a focused input was overwritten as the page rendered again. Its root's focus now (`component-views.ts`, `isFocused`).
- **Audited the rest:** the stylesheet (round 1, `styleRootOf`); fonts stay on the document on purpose, since `@font-face` works only there and shadow roots use those faces; nothing else assumes the document.
- **Tested there:** `test/browser/shadow-root.test.ts`, in Chrome and WebKit: rules in the root not the document, Show code and Hide code, a focused input kept, code highlighted. The README says a shadow root is supported and tested.

## `@compmd/devtools`: `stylesheets` apply in host mode, and one shared look

- **The preview links its `stylesheets` into its shadow root in host mode** (a frame's page already linked them); before, a host-mode page got no host stylesheet whatever was given.
- **`document.css`** moved from the language server's page into the package (`src/document.css`, exported as `@compmd/devtools/document.css`), one file for every host of the preview. Its colours are now `light-dark()`, so they follow the page's scheme switch in a frame and in the shadow root alike; its page rules cover a frame's `#page` and a host-mode `.host-page`.
- **The language server's page** takes it from the package: `preview/document-css.ts` emits it into the build (the server embeds and serves it as before) and serves it in dev; `preview/public/document.css` is gone.
- The tools' own stand-in look for a host-mode page (round 1) is gone: the page's look is the host's stylesheets.

## `@compmd/pack`

`compmd-pack dev` serves `@compmd/devtools/document.css` and gives it in `stylesheets`, as any host of the preview does.

## Tests

- create-pack's page test, on a wrapped pack's `render=both` demo, in host mode, in Chrome and WebKit: Show code opens the code, and the page has the preview's look.
- The calendar's page, looked at in light and after switching to dark: the site's look, Show code and Hide code, and the page, the code block and the calendar's frame all follow the switch.
- The renderer's, sandbox's, Developer Tools', editors' preview's, `@compmd/pack`'s, create-pack's and every pack's suites.
