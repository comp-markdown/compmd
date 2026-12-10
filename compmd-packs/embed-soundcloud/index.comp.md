---
md:
  import:
    - from: ./dist/embed-soundcloud.js
      names: [embed-soundcloud]
  export:
    pack: "@comp-markdown/embed-soundcloud"
    version: "0.1.0"
    names: [embed-soundcloud]
---

# @comp-markdown/embed-soundcloud

`embed-soundcloud` shows a SoundCloud track or playlist from its link: the host opens SoundCloud's player in its box, a row for a track and a list for a playlist, with the artist's credits, and the reader presses the player's own button to play. Until then the box shows a facade with the author's label, SoundCloud's name and a **Play** button, at the player's height. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-soundcloud[[Flickermood, Forss](https://soundcloud.com/forss/flickermood)]{url="https://soundcloud.com/forss/flickermood"}`.

A host that makes the pack permissive, with `https://w.soundcloud.com` in its `network`, opens the player as the page draws. Another asks the reader first, showing the player's address.

```compmd component=embed-soundcloud signature {width=100% max-width=40rem controls}
doc: |
  A SoundCloud track or playlist from its link, SoundCloud's player opened by the host in its box: as the page draws
  where the host makes the pack permissive, on the reader's confirmation otherwise. Its fallback should be the link,
  with the track's title and its artist.
keywords: [soundcloud, music, audio, track, playlist, embed, player]
print: fallback
params:
  url:
    type: url
    doc: |
      The track's link, `https://soundcloud.com/ARTIST/TRACK`, or a playlist's, `https://soundcloud.com/ARTIST/sets/…`,
      as SoundCloud's **Share** copies it.
examples:
  - |
    :: embed-soundcloud[[Flickermood, Forss](https://soundcloud.com/forss/flickermood)]{url="https://soundcloud.com/forss/flickermood"}
```
