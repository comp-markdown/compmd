---
md:
  import:
    - from: "@comp-markdown/embed-codepen@0"
      names: [embed-codepen]
---

Each example of `embed-codepen` shows its source, then what it draws. The pack is permissive here, with CodePen's origin, so each pen opens as the page draws, showing its result.

# A pen

The pen's link, with the link as the fallback: what a reader without the pack, a plain Markdown reader and paper get. This one is the pen CodePen's own documentation embeds.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-codepen@0"
      names: [embed-codepen]
---

:: embed-codepen[[Walkers, by Louis Hoebregts](https://codepen.io/Mamboleoo/pen/XWJPxpZ)]{url="https://codepen.io/Mamboleoo/pen/XWJPxpZ"}
````

# Its full page's address

The address of a pen's full page, or of its details, names the same pen.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-codepen@0"
      names: [embed-codepen]
---

:: embed-codepen[[The same pen, from its full page](https://codepen.io/Mamboleoo/full/XWJPxpZ)]{url="https://codepen.io/Mamboleoo/full/XWJPxpZ" max-width=28rem}
````
