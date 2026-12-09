+++
id = "01a20b7e-e742-7792-a7a5-3a02ee9455aa"
number = 92
title = "An element tag follows its rendering"
status = "approved"
tasks = ["CMD-290"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T02:59:55Z
updated = 2026-11-24T03:21:51Z
+++

Closes audit B2: an `ElementView`'s element follows its rendering's tag.

- `ElementView.update` compares the rendering's tag with its element's; when they differ it puts a new element of that tag in the old one's place (`#retag`), and the attributes and children are written into it as for any update (the children views move in). `dom` is now a getter over the current element; `Drawn` and `patch` read it when they need it, so they find the new one.
- I chose this over putting the tag in the node's shape: `shapeOf` sees only the node, and the tag depends on the page's definitions (references) and the host (`wikiLink`, `ownSchemes`). Here the one place that knows the tag, `renderingOf`, decides it. That also covers a link whose URL stops or starts being safe.
- Tests (`page.test.ts`): a reference link becomes a link when its definition is added and text again when it's removed; an image reference becomes an image; a wiki link becomes a link when the host answers and text again when it stops.
