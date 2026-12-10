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

`embed-codepen` shows a CodePen pen from its link: a facade with the author's label, CodePen's name and a **Run** button, 300 px tall, CodePen's own default. Nothing reaches CodePen until the reader clicks it; then the host opens the pen's embed in its place, showing its result, with tabs for its code. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-codepen[[Walkers, by Louis Hoebregts](https://codepen.io/Mamboleoo/pen/XWJPxpZ)]{url="https://codepen.io/Mamboleoo/pen/XWJPxpZ"}`.

The host opens the embed only for a pack it makes permissive, with `https://codepen.io` in its `network`. Another host shows its notice and the link on the reader's click.

```compmd component=embed-codepen signature {width=100%}
doc: |
  A CodePen pen from its link, its result opened on the reader's click, with nothing sent to CodePen before. Its
  fallback should be the link, with the pen's title and its author.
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
