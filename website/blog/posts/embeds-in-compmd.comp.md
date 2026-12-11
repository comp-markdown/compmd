---
title: "Embeds in CompMD: files, music, videos, posts and web pages"
date: 2026-12-14
summary: PDFs and files, Spotify and SoundCloud, YouTube and Vimeo, posts from Bluesky, X, Instagram and Mastodon, and whole web pages, each a line of Markdown with its link.
tags: [packs, embeds]
socialImage: { url: "embeds-in-compmd/social.png", alt: "Embeds in CompMD: a Spotify track, a YouTube video, a post on X and a post on Instagram, each shown in a CompMD document." }
---

Embedding another page, a document, a song or a video gives authors richer options to build their content. CompMD now
supports embedding files and PDFs, Spotify and SoundCloud, YouTube and Vimeo, posts from Bluesky, X, Instagram and
Mastodon, and whole web pages. Each one is a single line with its link, and a plain Markdown viewer still shows the
link. In this post we will go through each of the new embed components.

## Files and documents

Let's start with the files that go with a post: the budget, the minutes, the slides of a talk. `embed-file` shows a
file as a card the reader can download:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-file@0"
      names: [embed-file]
---

:: embed-file[[The club's budget, as a spreadsheet](./embeds-in-compmd/budget.csv)]{src=./embeds-in-compmd/budget.csv}
````

And `embed-pdf` shows a PDF's pages right in the document, with buttons to expand, open or download it:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-pdf@0"
      names: [embed-pdf]
---

:: embed-pdf[[The regatta's programme](./embeds-in-compmd/programme.pdf)]{src=./embeds-in-compmd/programme.pdf}
````

## Music embeds

A song of the week in a newsletter, or the album you are writing about. `embed-spotify` takes a track, an album, a
playlist or a podcast:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-spotify@0"
      names: [embed-spotify]
---

:: embed-spotify[[Never Gonna Give You Up, Rick Astley](https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT)]{url="https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT"}

:: embed-spotify[[Today's Top Hits, a Spotify playlist](https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M)]{url="https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M"}
````

And `embed-soundcloud` does the same for SoundCloud:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-soundcloud@0"
      names: [embed-soundcloud]
---

:: embed-soundcloud[[Flickermood, Forss](https://soundcloud.com/forss/flickermood)]{url="https://soundcloud.com/forss/flickermood"}
````

## Video embeds

The talk you are writing about, or a how-to video. `embed-youtube` takes a YouTube link, and a link that starts at a
time starts the player there:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-youtube@0"
      names: [embed-youtube]
---

:: embed-youtube[[The video YouTube's player documentation embeds](https://youtu.be/M7lc1UVf-VE)]{url="https://youtu.be/M7lc1UVf-VE"}
````

`embed-vimeo` does the same for Vimeo:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-vimeo@0"
      names: [embed-vimeo]
---

:: embed-vimeo[[Vimeo's own video of its player](https://vimeo.com/76979871)]{url="https://vimeo.com/76979871"}
````

## Social media embeds

A post from Bluesky, X, Instagram or Mastodon is the same one line with the post's link, and it shows as its own site
draws it:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-bluesky@0"
      names: [embed-bluesky]
    - from: "@comp-markdown/embed-x@0"
      names: [embed-x]
---

:: embed-bluesky[[Bluesky's post on its new version](https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n4dlnvtgi22g)]{url="https://bsky.app/profile/did:plc:z72i7hdynmk6r22z27h6tvur/post/3n4dlnvtgi22g"}

:: embed-x[[just setting up my twttr](https://x.com/jack/status/20)]{url="https://x.com/jack/status/20"}
````

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-instagram@0"
      names: [embed-instagram]
---

:: embed-instagram[[The world record egg](https://www.instagram.com/p/BsOGulcndj-/)]{url="https://www.instagram.com/p/BsOGulcndj-/"}
````

Mastodon has many servers, and `embed-mastodon` takes a post's link on any of them:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-mastodon@0"
      names: [embed-mastodon]
---

:: embed-mastodon[[Mastodon on portability](https://mastodon.social/@Mastodon/117762358651459689)]{url="https://mastodon.social/@Mastodon/117762358651459689"}
````

## A whole web page

And finally, `embed-page` shows a whole web page in place, here one of my posts on another blog:

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-page@0"
      names: [embed-page]
---

:: embed-page[[Do programmers actually need touch typing?](https://blog.hakanserce.com/post/do-programmers-actually-need-touch-typing/)]{url="https://blog.hakanserce.com/post/do-programmers-actually-need-touch-typing/" aspect-ratio=3/4}
````

## Conclusion

Feel free to copy and try the examples in the [playground](https://compmd.dev/playground/) or in your favorite editor
([the Author's Guide](https://compmd.dev/guides/authors/)). Each pack's README on npm says how to add it to your own
blog or app. And please let me know if you see any issues or have any feedback, in the comments below or in
[an issue on GitHub](https://github.com/comp-markdown/compmd/issues).

Until next time...

Hakan Serce
