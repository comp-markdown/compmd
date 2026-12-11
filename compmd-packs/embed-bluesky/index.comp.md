---
md:
  import:
    - from: ./dist/embed-bluesky.js
      names: [embed-bluesky]
  export:
    pack: "@comp-markdown/embed-bluesky"
    version: "0.1.0"
    names: [embed-bluesky]
---

# @comp-markdown/embed-bluesky

`embed-bluesky` shows a Bluesky post from its link: the host opens Bluesky's embed of the post in its box, 600 pixels high, the post scrolling in it when it is taller. Until then the box shows a facade with the author's label, Bluesky's name and a **Show the post** button. The link names the post's author by their DID (`did:plc:…`), not their handle: Bluesky's **Embed post**, in the post's menu, gives it. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-bluesky[[Bluesky's post on its new version](https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n4dlnvtgi22g)]{url="https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n4dlnvtgi22g"}`.

A host that makes the pack permissive, with `https://embed.bsky.app` in its `network`, opens the post as the page draws. Another asks the reader first, showing the post's embed address.

```compmd component=embed-bluesky signature {width=100% max-width=34rem controls}
doc: |
  A Bluesky post from its link, which names its author's DID, Bluesky's embed of it opened by the host in its box: as
  the page draws where the host makes the pack permissive, on the reader's confirmation otherwise. 600 pixels high;
  `height` changes it. Its fallback should be the link, with what the post says.
keywords: [bluesky, post, social, embed, atproto]
print: fallback
params:
  url:
    type: url
    doc: The post's link, `https://bsky.app/profile/did:plc:…/post/…`, which names its author's DID; Bluesky's "Embed post" gives it.
examples:
  - |
    :: embed-bluesky[[Bluesky's post on its new version](https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n4dlnvtgi22g)]{url="https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n4dlnvtgi22g"}
```
