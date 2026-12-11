---
md:
  import:
    - from: "@comp-markdown/embed-x@0"
      names: [embed-x]
---

Each example of `embed-x` shows its source, then what it draws. The pack is permissive here, with X's embeds' origin, so each post opens as the page draws.

# A post

The post's link, with the link as the fallback: what a reader without the pack, a plain Markdown reader and paper get.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-x@0"
      names: [embed-x]
---

:: embed-x[[just setting up my twttr](https://x.com/jack/status/20)]{url="https://x.com/jack/status/20"}
````

# A shorter box

`height` sets the box's height, for a post of a line or two; a taller one scrolls in it.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-x@0"
      names: [embed-x]
---

:: embed-x[[The same post, in a shorter box](https://twitter.com/jack/status/20)]{url="https://twitter.com/jack/status/20" height=16rem}
````
