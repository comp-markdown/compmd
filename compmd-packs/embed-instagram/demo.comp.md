---
md:
  import:
    - from: "@comp-markdown/embed-instagram@0"
      names: [embed-instagram]
---

Each example of `embed-instagram` shows its source, then what it draws. The pack is permissive here, with Instagram's origin, so each post opens as the page draws.

# A post

The post's link, with the link as the fallback: what a reader without the pack, a plain Markdown reader and paper get.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-instagram@0"
      names: [embed-instagram]
---

:: embed-instagram[[The world record egg](https://www.instagram.com/p/BsOGulcndj-/)]{url="https://www.instagram.com/p/BsOGulcndj-/"}
````

# A shorter box

`height` sets the box's height; the post scrolls in it, its caption below the picture.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-instagram@0"
      names: [embed-instagram]
---

:: embed-instagram[[The same post, in a shorter box](https://instagram.com/p/BsOGulcndj-)]{url="https://instagram.com/p/BsOGulcndj-" height=30rem}
````
