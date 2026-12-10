---
md:
  import:
    - from: ./dist/embed-youtube.js
      names: [embed-youtube]
  export:
    pack: "@comp-markdown/embed-youtube"
    version: "0.1.0"
    names: [embed-youtube]
---

# @comp-markdown/embed-youtube

`embed-youtube` shows a YouTube video from its share link: the host opens YouTube's player, from `www.youtube-nocookie.com`, in its box, and the reader presses the player's own button to play. Until then the box shows a facade with the author's label, YouTube's name and a **Play** button, at the player's size. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-youtube[[The talk](https://youtu.be/M7lc1UVf-VE)]{url="https://youtu.be/M7lc1UVf-VE"}`.

A host that makes the pack permissive, with `https://www.youtube-nocookie.com` in its `network`, opens the player as the page draws. Another asks the reader first, showing the player's address.

```compmd component=embed-youtube signature {width=100% max-width=40rem controls}
doc: |
  A YouTube video from its share link, YouTube's player opened by the host in its box: as the page draws where the
  host makes the pack permissive, on the reader's confirmation otherwise. Its fallback should be the link, with the
  video's title.
keywords: [youtube, video, embed, player]
print: fallback
params:
  url:
    type: url
    doc: |
      The video's share link, `https://youtu.be/…`, with `?t=` for the second it starts at, or its watch page's
      address, `https://www.youtube.com/watch?v=…`.
examples:
  - |
    :: embed-youtube[[The talk](https://youtu.be/M7lc1UVf-VE)]{url="https://youtu.be/M7lc1UVf-VE"}
```
