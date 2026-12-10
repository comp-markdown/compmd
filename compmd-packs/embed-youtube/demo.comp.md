---
md:
  import:
    - from: "@comp-markdown/embed-youtube@0"
      names: [embed-youtube]
---

Each example of `embed-youtube` shows its source, then what it draws. The pack is permissive here, with YouTube's player's origin, so the player opens as the page draws, and its own button plays the video.

# A video

The share link, as YouTube's **Share** button copies it, with the link as the fallback: what a reader without the pack, a plain Markdown reader and paper get.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-youtube@0"
      names: [embed-youtube]
---

:: embed-youtube[[The video YouTube's player documentation embeds](https://youtu.be/M7lc1UVf-VE)]{url="https://youtu.be/M7lc1UVf-VE"}
````

# From a point in the video

A share link with **Start at** checked has `?t=`, the second the player starts at.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-youtube@0"
      names: [embed-youtube]
---

:: embed-youtube[[The same video, from 0:30](https://youtu.be/M7lc1UVf-VE?t=30)]{url="https://youtu.be/M7lc1UVf-VE?t=30" max-width=24rem}
````
