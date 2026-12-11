---
md:
  import:
    - from: ./dist/embed-instagram.js
      names: [embed-instagram]
  export:
    pack: "@comp-markdown/embed-instagram"
    version: "0.1.0"
    names: [embed-instagram]
---

# @comp-markdown/embed-instagram

`embed-instagram` shows an Instagram post or reel from its link: the host opens Instagram's embed of the post in its box, 720 pixels high, the post scrolling in it when it is taller. Until then the box shows a facade with the author's label, Instagram's name and a **Show the post** button. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-instagram[[The world record egg](https://www.instagram.com/p/BsOGulcndj-/)]{url="https://www.instagram.com/p/BsOGulcndj-/"}`.

A host that makes the pack permissive, with `https://www.instagram.com` in its `network`, opens the post as the page draws. Another asks the reader first, showing the post's embed address.

```compmd component=embed-instagram signature {width=100% max-width=34rem controls}
doc: |
  An Instagram post or reel from its link, Instagram's embed of it opened by the host in its box: as the page draws
  where the host makes the pack permissive, on the reader's confirmation otherwise. 720 pixels high; `height` changes
  it. Its fallback should be the link, with what the post shows.
keywords: [instagram, post, reel, photo, social, embed]
print: fallback
params:
  url:
    type: url
    doc: The post's link, `https://www.instagram.com/p/…/`, or a reel's, `https://www.instagram.com/reel/…/`.
examples:
  - |
    :: embed-instagram[[The world record egg](https://www.instagram.com/p/BsOGulcndj-/)]{url="https://www.instagram.com/p/BsOGulcndj-/"}
```
