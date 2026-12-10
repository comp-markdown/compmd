---
md:
  import:
    - from: ./dist/embed-vimeo.js
      names: [embed-vimeo]
  export:
    pack: "@comp-markdown/embed-vimeo"
    version: "0.1.0"
    names: [embed-vimeo]
---

# @comp-markdown/embed-vimeo

`embed-vimeo` shows a Vimeo video from its link: the host opens Vimeo's player in its box, asked not to track the reader (`dnt=1`), and the reader presses the player's own button to play. Until then the box shows a facade with the author's label, Vimeo's name and a **Play** button, at the player's size. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-vimeo[[The film](https://vimeo.com/76979871)]{url="https://vimeo.com/76979871"}`.

A host that makes the pack permissive, with `https://player.vimeo.com` in its `network`, opens the player as the page draws. Another asks the reader first, showing the player's address.

```compmd component=embed-vimeo signature {width=100% max-width=40rem controls}
doc: |
  A Vimeo video from its link, Vimeo's player opened by the host in its box: as the page draws where the host makes
  the pack permissive, on the reader's confirmation otherwise. Its fallback should be the link, with the video's title.
keywords: [vimeo, video, film, embed, player]
print: fallback
params:
  url:
    type: url
    doc: The video's link, `https://vimeo.com/…`, with an unlisted video's key after it, `https://vimeo.com/…/…`.
examples:
  - |
    :: embed-vimeo[[The film](https://vimeo.com/76979871)]{url="https://vimeo.com/76979871"}
```
