---
md:
  import:
    - from: "@comp-markdown/embed-mastodon@0"
      names: [embed-mastodon]
---

Each example of `embed-mastodon` shows its source, then what it draws. The pack is permissive here, with one server, `https://mastodon.social`, so its posts open as the page draws.

# A post

The post's link on its author's server, with the link as the fallback: what a reader without the pack, a plain Markdown reader and paper get.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-mastodon@0"
      names: [embed-mastodon]
---

:: embed-mastodon[[Mastodon on portability](https://mastodon.social/@Mastodon/117762358651459689)]{url="https://mastodon.social/@Mastodon/117762358651459689"}
````

# A shorter box

`height` sets the box's height; a taller post scrolls in it.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-mastodon@0"
      names: [embed-mastodon]
---

:: embed-mastodon[[The same post, in a shorter box](https://mastodon.social/@Mastodon/117762358651459689)]{url="https://mastodon.social/@Mastodon/117762358651459689" height=20rem}
````
