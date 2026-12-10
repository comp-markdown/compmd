---
md:
  import:
    - from: "@comp-markdown/embed-vimeo@0"
      names: [embed-vimeo]
---

Each example of `embed-vimeo` shows its source, then what it draws. The pack is permissive here, with Vimeo's player's origin, so the player opens as the page draws, and its own button plays the video.

# A video

The video's link, with the link as the fallback: what a reader without the pack, a plain Markdown reader and paper get.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-vimeo@0"
      names: [embed-vimeo]
---

:: embed-vimeo[[Vimeo's own video of its player](https://vimeo.com/76979871)]{url="https://vimeo.com/76979871"}
````

# Beside the text

Narrower, in a row with what it goes with.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-vimeo@0"
      names: [embed-vimeo]
---

::: row {gap=m align-items=center}
:: embed-vimeo[[The same video, smaller](https://vimeo.com/76979871)]{url="https://vimeo.com/76979871" max-width=20rem}

**Watch it here**, beside what the post says about it, or follow the link to Vimeo.
::: /row
````
