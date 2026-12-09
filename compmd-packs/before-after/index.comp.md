---
md:
  import:
    - from: ./dist/before-after.js
      names: [before-after]
  export:
    pack: "@comp-markdown/before-after"
    version: "0.1.0"
    names: [before-after]
---

# @comp-markdown/before-after

`before-after` shows two images of one scene, one over the other, with a divider the reader drags, or moves with the arrow keys, to show more of either: the image before on the divider's left, the image after on its right. Both are files the document names, in its folder or allowed as remote images are, and the before image gives the box its shape. On paper the two print side by side.

```compmd component=before-after signature
keywords: [before and after, compare, comparison, slider, image, photo]
doc: |
  Two images of one scene, compared with a divider the reader moves: the before on its left, the after on its right.
  Its fallback should say what changed, for a reader without the pack, and is what a screen reader reads.
params:
  before:
    type: file
    accept: [image/*]
    doc: The image before, which gives the box its shape.
  after:
    type: file
    accept: [image/*]
    doc: The image after, of the same scene and shape.
  start:
    type: number
    default: 50
    doc: Where the divider starts, in percent of the width from the left.
examples:
  - |
    :: before-after[The harbour wall before the repairs, cracked, and after, rebuilt] {before=./images/wall-before.svg after=./images/wall-after.svg}
```
