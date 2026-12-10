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

`embed-soundcloud` shows a SoundCloud track or playlist from its link: a facade with the author's label, SoundCloud's name and a **Play** button, at the player's height, a row for a track and a list for a playlist. Nothing reaches SoundCloud until the reader clicks it; then the host opens SoundCloud's player in its place, with the artist's credits, and the reader presses the player's own button to play. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-soundcloud[[Flickermood, Forss](https://soundcloud.com/forss/flickermood)]{url="https://soundcloud.com/forss/flickermood"}`.

The host opens the player only for a pack it makes permissive, with `https://w.soundcloud.com` in its `network`. Another host shows its notice and the link on the reader's click.

```compmd component=embed-soundcloud signature {width=100% max-width=40rem}
doc: |
  A SoundCloud track or playlist from its link, opened on the reader's click, with nothing sent to SoundCloud before.
  Its fallback should be the link, with the track's title and its artist.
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
