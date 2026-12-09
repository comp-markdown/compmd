+++
id = "01a22e48-2bb2-7555-bdc7-88ed84b48aee"
number = 241
title = "Component: word-cloud"
status = "approved"
tasks = ["CMD-349"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-30T21:06:51Z
updated = 2026-12-01T00:38:01Z
+++

Round 2 (c1, c2, and CR-240 c3, rely on the host's style):

- **Upright words:** a `turns` param: `some`, the default, about a third upright, read bottom to top; `none`; `any`, at any angle of a quarter turn either way, in eighths. The heaviest word is always level. Named `turns`, not `rotate` as proposed in c4: `rotate` is a common param that turns the component's box, which a signature can't declare (F013, the build said so).
- **Colours and font from the host's theme:** the heaviest words (the top quarter of the weights) in `--compmd-accent`, the spec's default where the host sets none; the rest in the text's colour, fainter as they are lighter; measured and drawn in the host's font, the frame page's body font. Set through the CSSOM, which a strict frame allows. No palette or look of the cloud's own.
- The same words give the same cloud each time: the angles have a seed of their own.

Tests: the SVG (accent, turn, font), the host's font; the page in Chrome and WebKit: some words upright and the heaviest level, the heaviest in the default accent and the lightest in the page's colour, in dark. Looked at in the browser.
