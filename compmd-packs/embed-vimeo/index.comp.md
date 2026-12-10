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

`embed-vimeo` shows a Vimeo video from its link: a facade with the author's label, Vimeo's name and a **Play** button, at the player's size. Nothing reaches Vimeo until the reader clicks it; then the host opens Vimeo's player in its place, asked not to track the reader (`dnt=1`), and the reader presses the player's own button to play. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-vimeo[[The film](https://vimeo.com/76979871)]{url="https://vimeo.com/76979871"}`.

The host opens the player only for a pack it makes permissive, with `https://player.vimeo.com` in its `network`. Another host shows its notice and the link on the reader's click.

```compmd component=embed-vimeo signature {width=100% max-width=40rem}
doc: |
  A Vimeo video from its link, opened on the reader's click, with nothing sent to Vimeo before. Its fallback should be
  the link, with the video's title.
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
