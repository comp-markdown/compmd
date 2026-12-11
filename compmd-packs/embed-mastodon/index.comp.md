---
md:
  import:
    - from: ./dist/embed-mastodon.js
      names: [embed-mastodon]
  export:
    pack: "@comp-markdown/embed-mastodon"
    version: "0.1.0"
    names: [embed-mastodon]
---

# @comp-markdown/embed-mastodon

`embed-mastodon` shows a Mastodon post from its link, on any server: the host opens the server's embed of the post in its box, 600 pixels high, the post scrolling in it when it is taller. Until then the box shows a facade with the author's label, the post's server and a **Show the post** button. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-mastodon[[Mastodon on portability](https://mastodon.social/@Mastodon/117762358651459689)]{url="https://mastodon.social/@Mastodon/117762358651459689"}`.

A host that makes the pack permissive opens posts as the page draws, only from the servers it lists in its `network`. Another asks the reader first, showing the post's embed address, for a post on any `https:` server.

```compmd component=embed-mastodon signature {width=100% max-width=34rem controls}
doc: |
  A Mastodon post from its link, on any server, the server's embed of it opened by the host in its box: as the page
  draws for a server the host lists where it makes the pack permissive, on the reader's confirmation otherwise. 600
  pixels high; `height` changes it. Its fallback should be the link, with what the post says.
keywords: [mastodon, fediverse, post, social, embed]
print: fallback
params:
  url:
    type: url
    doc: The post's link on its author's server, `https://<server>/@<user>/<number>`.
examples:
  - |
    :: embed-mastodon[[Mastodon on portability](https://mastodon.social/@Mastodon/117762358651459689)]{url="https://mastodon.social/@Mastodon/117762358651459689"}
```
