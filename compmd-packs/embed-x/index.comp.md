---
md:
  import:
    - from: ./dist/embed-x.js
      names: [embed-x]
  export:
    pack: "@comp-markdown/embed-x"
    version: "0.1.0"
    names: [embed-x]
---

# @comp-markdown/embed-x

`embed-x` shows an X post from its link: the host opens X's embed of the post in its box, asked not to track the reader (`dnt=true`), 600 pixels high, the post scrolling in it when it is taller. Until then the box shows a facade with the author's label, X's name and a **Show the post** button. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-x[[just setting up my twttr](https://x.com/jack/status/20)]{url="https://x.com/jack/status/20"}`.

A host that makes the pack permissive, with `https://platform.twitter.com` in its `network`, opens the post as the page draws. Another asks the reader first, showing the post's embed address.

```compmd component=embed-x signature {width=100% max-width=34rem controls}
doc: |
  An X post from its link, X's embed of it opened by the host in its box: as the page draws where the host makes the
  pack permissive, on the reader's confirmation otherwise. 600 pixels high; `height` changes it. Its fallback should be
  the link, with what the post says.
keywords: [x, twitter, post, social, embed]
print: fallback
params:
  url:
    type: url
    doc: The post's link, `https://x.com/…/status/…`, or the same on twitter.com.
examples:
  - |
    :: embed-x[[just setting up my twttr](https://x.com/jack/status/20)]{url="https://x.com/jack/status/20"}
```
