---
md:
  import:
    - from: ./dist/embed-spotify.js
      names: [embed-spotify]
  export:
    pack: "@comp-markdown/embed-spotify"
    version: "0.1.0"
    names: [embed-spotify]
---

# @comp-markdown/embed-spotify

`embed-spotify` shows a Spotify track, album, playlist, podcast episode or show from its share link: a facade with the author's label, Spotify's name and a **Play** button, at the player's height, a row for a track or an episode and a list for the rest. Nothing reaches Spotify until the reader clicks it; then the host opens Spotify's player in its place, and the reader presses the player's own button to play. Its fallback is the link, what a reader without the pack, a plain Markdown reader and paper get: `:: embed-spotify[[The song](https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT)]{url="https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT"}`.

The host opens the player only for a pack it makes permissive, with `https://open.spotify.com` in its `network`. Another host shows its notice and the link on the reader's click.

```compmd component=embed-spotify signature {width=100% max-width=40rem}
doc: |
  A Spotify track, album, playlist, episode or show from its share link, opened on the reader's click, with nothing
  sent to Spotify before. Its fallback should be the link, with what it is.
keywords: [spotify, music, song, album, playlist, podcast, embed, player]
print: fallback
params:
  url:
    type: url
    doc: |
      The share link Spotify's **Share** copies, `https://open.spotify.com/track/…`, or an album's, a playlist's, an
      episode's or a show's.
examples:
  - |
    :: embed-spotify[[The song](https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT)]{url="https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT"}
```
