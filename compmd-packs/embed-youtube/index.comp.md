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

`embed-youtube` shows a YouTube video from its share link: a facade with the author's label, YouTube's name and a **Play** button, at the player's size. Nothing reaches YouTube until the reader clicks it; then the host opens YouTube's player, from `www.youtube-nocookie.com`, in its place, and the reader presses the player's own button to play. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-youtube[[The talk](https://youtu.be/M7lc1UVf-VE)]{url="https://youtu.be/M7lc1UVf-VE"}`.

The host opens the player only for a pack it makes permissive, with `https://www.youtube-nocookie.com` in its `network`. Another host shows its notice and the link on the reader's click.

```compmd component=embed-youtube signature {width=100% max-width=40rem}
doc: |
  A YouTube video from its share link, opened on the reader's click, with nothing sent to YouTube before. Its fallback
  should be the link, with the video's title.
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
