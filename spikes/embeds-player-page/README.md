# Spike: the player page (CMD-734)

Checks [Embeds under the host's policy](../../docs/embeds-under-the-host-policy.md) in Chrome and WebKit, with each
provider's real player: a host's page with `cspFor`'s `frame-src`, a component's frame as the sandbox makes it, and the
player page on the frames' origin, which frames the provider's page. Its results are in that design's *What was checked*.

```sh
pnpm --dir spikes/embeds-player-page check                  # every browser, every setup
node spikes/embeds-player-page/run.ts webkit other          # one browser, one setup
```

It opens one page at a time, and reaches the providers' real sites (YouTube, Vimeo, Spotify, SoundCloud, CodePen,
Bluesky, X, Instagram, Mastodon, compmd.dev). Chrome is the installed one (`channel: "chrome"`), WebKit Playwright's.

- **`server.ts`**: two origins, `http://localhost:4811` (the host's) and `http://localhost:4812` (the frames'), each page
  with the headers the design gives it.
- **`pages/`**: the host's page (`host.js`), the component's frame (`component.js`: what strict code could try), and the
  player page (`player.js`, `player.css`).
- **`run.ts`**: the checks, written to `results/<browser>-<setup>.json` with a screenshot of each player. The screenshots
  show the providers' own content, so they stay where they are taken (`.gitignore`); the JSON is committed.

The setups: `same`, the frames on the host's own origin, under `/frames/` (a static host with one origin); `other`, the
frames on a second origin (here another port of `localhost`: another origin, the same site); `direct`, the control, a
host's page with no policy that frames the provider's page itself, as the sandbox does today.
