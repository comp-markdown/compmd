+++
id = "01a233d8-22b0-731e-b0a2-7ec05a99592b"
number = 273
title = "Website: the footer pinned, thin and on one line, with the section status on its left"
status = "approved"
tasks = ["CMD-524"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T23:02:12Z
updated = 2026-12-01T23:06:11Z
+++

The site's footer, as the maintainer asked for it in the session (2026-12-01): pinned to the window's bottom on every page, thin as the playground's, one line, with the section's status on its left and the copyright on its right. The status bar under the header (CMD-520) is gone: its line is the footer's left part now.

## What changed

- **Pinned:** on screen the footer is sticky at the window's bottom, over the page as the header is at its top, on every page; the page is a column at least as tall as the window, so on a short one it sits at the end too (`base.css`). `--footer`, its height, is what `scroll-padding-bottom` and the spec's sticky lists keep clear of (`spec.css`).
- **Thin:** the playground's footer (8 px padding, 12 px text) is every page's; the playground's own rule is gone.
- **The status on its left:** `Footer.svelte` takes the section's status (the spec's draft or version, its PDF and the other versions; a guide's PDF; the blog's line and feed; the pack index), which `ReadingPage.svelte` passes it, with the draft's tint on the footer. The landing page and the playground have none: the copyright alone, on the right.
- **One line, never wrapping:** the status's text ends in an ellipsis where it doesn't fit; its links stay whole. Below 60 rem, beside a status, the copyright leaves its licenses out; on a phone it is `© 2026 Hakan Serce.`. A page without a status keeps the whole copyright, ending in an ellipsis on a phone.
- Print and the PDFs are as they were: the footer is hidden there.

## Checks

- The site check: every page's footer ends at the window's bottom as it opens, one line tall, light and dark, at the desktop and phone widths, and the Components page's. `cargo make site` passes.
- Screenshots: the spec and the blog at 1280 px and 390 px, a chapter, the landing page and the playground.
