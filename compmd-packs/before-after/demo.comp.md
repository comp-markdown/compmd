---
md:
  import:
    - from: "@comp-markdown/before-after@0"
      names: [before-after]
---

Each example of `before-after` shows its source, then what it draws.

# Before and after

A `before-after` leaf lays its `after` image over its `before` image, the divider halfway. Drag it, or focus it and press the arrow keys: the image before shows on its left, the image after on its right. Its fallback is what a screen reader reads, and what shows without the pack.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/before-after@0"
      names: [before-after]
---

:: before-after[The harbour wall before the repairs, cracked, and after, rebuilt with a railing] {before=./images/wall-before.svg after=./images/wall-after.svg}
````

# Where the divider starts

`start` puts the divider elsewhere at first, in percent of the width from the left: here most of the picture is the wall after.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/before-after@0"
      names: [before-after]
---

:: before-after[The harbour wall, mostly after the repairs] {before=./images/wall-before.svg after=./images/wall-after.svg start=20}
````

# A file that isn't there

The fallback shows instead, and the host reports the missing file.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/before-after@0"
      names: [before-after]
---

:: before-after[The pier, before and after] {before=./images/pier-before.jpg after=./images/pier-after.jpg}
````
