# @comp-markdown/embed

The embeds' shared part ([the embeds' design](../../docs/embeds.md), decision 10): the facade a reader clicks and the ask for a provider's player. It is never published. Each provider's pack (`embed-youtube`, …) names it in `devDependencies` (`"@comp-markdown/embed": "workspace:*"`), and its build bundles it into the pack's module.

A provider's pack gives `embed` its `Provider`:

```ts
import { embed } from "@comp-markdown/embed";

export default embed({
  name: "YouTube",
  action: "Play",
  player: (url) => playerOf(url), // the player's address for a share link, or undefined
  allow: ["encrypted-media", "fullscreen", "picture-in-picture"],
  size: { ratio: "16 / 9" },
});
```

`size` is the player's, a ratio or a height in pixels, or a function of the address for a provider whose players differ: Spotify's is a row for a song and a list for an album.

Its signature declares the address as a `url` param, says `print: fallback`, and its uses write the share link as their fallback:

```compmd
:: embed-youtube[[Talk: CompMD in ten minutes](https://youtu.be/M7lc1UVf-VE)]{url="https://youtu.be/M7lc1UVf-VE"}
```

The facade shows the author's label, the provider's name and the button, at the player's size, and fetches nothing. The component asks the host for the player with `frame` (spec §7.4) as it draws, and the button asks again. The host opens the player at once for a permissive use given the player's origin, and for a strict one once the reader confirms it.
