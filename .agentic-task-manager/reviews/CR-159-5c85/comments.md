## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-11-26T00:14:07Z · c1
  we should do the one imported from its own file as well, that is probably the more common use for this capability.
  - **claude:89a77ee9** · 2026-11-26T00:14:23Z · c2
    Agreed, doing it in this review: on a component file import (./Chart.jsx), generate writes its signature fence into the document, and update works on a fence for an imported component too.
  - **claude:89a77ee9** · 2026-11-26T00:28:23Z · c3
    Done in 8a91ba0: on a component file import, generate writes the fence after the frontmatter; update works from the fence of an imported component. The round also shows c06794b, which is CMD-427 (CR-160): only 8a91ba0 is this change.
