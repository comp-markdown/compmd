+++
id = "01a235d1-d7c8-716f-b1cd-50a7bab7d590"
number = 280
title = "Landing page: examples in host mode, none cut"
status = "approved"
tasks = ["CMD-528"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T08:14:34Z
updated = 2026-12-02T16:47:12Z
+++

The landing page's table-cell example was cut after its second row (its page 249px tall in a 152px frame), and the code renderer example by 26px (314 in 288). Each rendered its whole page in a strict frame with a fixed height, which a frame doesn't grow past.

As the maintainer chose (B): the three examples with components in code (the JSX meter, the code renderer, the table cell) now render through the sandbox in host mode, as "Your own components, live" and the hero already did: the page is the site's, so its box takes the page's height at every width, and each component still runs in a strict frame of its own. The fixed heights, the frame mode in `Example.svelte` and `framed.ts`, and the styles only it used are gone.

The site check now checks, for each of the three, that its box holds its page and each frame its component, besides what they draw. `cargo make site` passes; the website's lint is clean.
