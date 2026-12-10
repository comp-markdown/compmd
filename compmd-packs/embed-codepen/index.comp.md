---
md:
  import:
    - from: ./dist/embed-codepen.js
      names: [embed-codepen]
  export:
    pack: "@comp-markdown/embed-codepen"
    version: "0.1.0"
    names: [embed-codepen]
---

# @comp-markdown/embed-codepen

`embed-codepen` shows a CodePen pen from its link: the host opens the pen's embed in its box, showing its result, with tabs for its code, 300 px tall, CodePen's own default. Until then the box shows a facade with the author's label, CodePen's name and a **Run** button. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-codepen[[Walkers, by Louis Hoebregts](https://codepen.io/Mamboleoo/pen/XWJPxpZ)]{url="https://codepen.io/Mamboleoo/pen/XWJPxpZ"}`.

A host that makes the pack permissive, with `https://codepen.io` in its `network`, opens the embed as the page draws. Another asks the reader first, showing the embed's address.

```compmd component=embed-codepen signature {width=100% controls}
doc: |
  A CodePen pen from its link, its result opened by the host in its box: as the page draws where the host makes the
  pack permissive, on the reader's confirmation otherwise. Its fallback should be the link, with the pen's title and
  its author.
keywords: [codepen, code, demo, css, javascript, embed]
print: fallback
params:
  url:
    type: url
    doc: The pen's link, `https://codepen.io/USER/pen/…`, or its full page's or its details' address.
examples:
  - |
    :: embed-codepen[[Walkers, by Louis Hoebregts](https://codepen.io/Mamboleoo/pen/XWJPxpZ)]{url="https://codepen.io/Mamboleoo/pen/XWJPxpZ"}
```
