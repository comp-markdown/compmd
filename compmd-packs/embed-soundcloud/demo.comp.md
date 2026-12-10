---
md:
  import:
    - from: "@comp-markdown/embed-soundcloud@0"
      names: [embed-soundcloud]
---

Each example of `embed-soundcloud` shows its source, then what it draws. The pack is permissive here, with SoundCloud's player's origin, so the player opens as the page draws, and its own button plays.

# A track

A track's link, as SoundCloud's **Share** copies it, with the link as the fallback: what a reader without the pack, a plain Markdown reader and paper get. A track is a row, as SoundCloud's player is.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-soundcloud@0"
      names: [embed-soundcloud]
---

:: embed-soundcloud[[Flickermood, Forss](https://soundcloud.com/forss/flickermood)]{url="https://soundcloud.com/forss/flickermood"}
````

# A playlist

A playlist has its list, so its player is taller.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-soundcloud@0"
      names: [embed-soundcloud]
---

:: embed-soundcloud[[Soulhack, Forss](https://soundcloud.com/forss/sets/soulhack)]{url="https://soundcloud.com/forss/sets/soulhack"}
````
