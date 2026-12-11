---
md:
  import:
    - from: "@comp-markdown/embed-bluesky@0"
      names: [embed-bluesky]
---

Each example of `embed-bluesky` shows its source, then what it draws. The pack is permissive here, with Bluesky's embeds' origin, so each post opens as the page draws.

# A post

The post's link, which names its author's DID, with the link as the fallback: what a reader without the pack, a plain Markdown reader and paper get.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-bluesky@0"
      names: [embed-bluesky]
---

:: embed-bluesky[[Bluesky's post on its new version](https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n4dlnvtgi22g)]{url="https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n4dlnvtgi22g"}
````

# A shorter box

`height` sets the box's height, for a post of a few lines; a taller one scrolls in it.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-bluesky@0"
      names: [embed-bluesky]
---

:: embed-bluesky[[The same post, in a shorter box](https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n4dlnvtgi22g)]{url="https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n4dlnvtgi22g" height=20rem}
````
