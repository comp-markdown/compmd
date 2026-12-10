---
md:
  import:
    - from: "@comp-markdown/embed-spotify@0"
      names: [embed-spotify]
---

Each example of `embed-spotify` shows its source, then what it draws. The pack is permissive here, with Spotify's player's origin, so the player opens as the page draws, and its own button plays.

# A song

A track's share link, as Spotify's **Share** copies it, with the link as the fallback: what a reader without the pack, a plain Markdown reader and paper get. A track is a row, as Spotify's player is.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-spotify@0"
      names: [embed-spotify]
---

:: embed-spotify[[Never Gonna Give You Up, Rick Astley](https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT)]{url="https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT"}
````

# A playlist

An album, a playlist or a show has its list, so its player is taller.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-spotify@0"
      names: [embed-spotify]
---

:: embed-spotify[[Today's Top Hits, a Spotify playlist](https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M)]{url="https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M"}
````
