# @comp-markdown/embed-soundcloud

A [CompMD](https://compmd.dev/) pack: `embed-soundcloud`, a SoundCloud track or playlist from its link. The host opens SoundCloud's player in its box, and the reader presses the player's own button to play. By default the host opens it as the page draws; a host may ask the reader first, showing the player's address. Until then the box shows a facade: the author's label, SoundCloud's name and a **Play** button, at the player's height. The design is [the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/embed-soundcloud@1"
      names: [embed-soundcloud]
---

:: embed-soundcloud[[Flickermood, Forss](https://soundcloud.com/forss/flickermood)]{url="https://soundcloud.com/forss/flickermood"}
```

- **`url`** is the track's link, `https://soundcloud.com/ARTIST/TRACK`, or a playlist's, `https://soundcloud.com/ARTIST/sets/…`, as SoundCloud's **Share** copies it; its `si` and `utm_` parameters aren't passed on. Another address (an artist's page, a short `on.soundcloud.com` link) shows the fallback, and the host reports why.
- **Its fallback is the link**, with the track's title and its artist: what a reader without the pack, a plain Markdown reader, a host that renders it in a frame of its own, and paper get. On paper it always prints the link, the player open or not.
- **Its height** is the player's: 166 px for a track, a row, and 450 px for a playlist, with its list. It is as wide as the column, up to 40rem.
- **Its controls** are a diagram's: zoom, and **Expand**, which shows the player over the whole window, Escape putting it back. `{controls=expand}` keeps only Expand, and `{controls=false}` takes them away.
- **No autoplay:** the player opens ready, and the reader plays it.
- **Nothing of SoundCloud's from the pack:** no title, artwork or script. The host decides when SoundCloud hears of the reader, as its player opens.

## A host offers it

The player is another origin's page. By default a host opens it as the page draws, so SoundCloud sees every reader of the page: a configuration (`compmd.config.json`) that doesn't list the pack gives it SoundCloud's origin, as if it wrote

```json
{ "packs": { "@comp-markdown/embed-soundcloud": { "trust": "permissive", "network": ["https://w.soundcloud.com"] } } }
```

A host that wants the reader asked first writes `"embeds": "confirm"`, for all of CompMD's embeds, or lists the pack strict, `{ "packs": { "@comp-markdown/embed-soundcloud": {} } }`: the box then shows the player's full address and an **Open** button, which opens it. Either way the host's page frames the player with SoundCloud's own origin and the features a player uses, never `autoplay`.

## Size

`dist/embed-soundcloud.js` is 2.5 KB minified (measured 2026-12-10): the facade and SoundCloud's links.

## Licences

The pack is Apache 2.0, and bundles nothing from npm. SoundCloud's player is SoundCloud's, and credits the artist and SoundCloud, as SoundCloud's terms ask of what streams their sounds ([the embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md#the-terms-of-the-providers)).

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/embed-soundcloud dev     # the test page, demo.comp.md in host mode, the pack permissive with SoundCloud's origin
pnpm --dir compmd-packs/embed-soundcloud test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/embed-soundcloud lint    # the type check
```

The page tests stand in for SoundCloud: they record every request to SoundCloud's addresses, check only the players' go out, and answer the player's own.

## Releases

The pack has its own version. `cargo make release-packs` tags it `embed-soundcloud-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/embed-soundcloud@1`.
- **0.1.0:** the first version.
