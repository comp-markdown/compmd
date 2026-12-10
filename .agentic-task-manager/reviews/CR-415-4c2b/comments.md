## docs/embeds.md:64 · round 1 · t1
> 1. **One click, or always two?** The proposal (decision 4) plays on the facade's click where the browser allows it (Chrome), and needs the player's own button in Safari. Or never pass the autoplay parameter: the facade opens the player, and the reader always presses its play button, the same in every browser.

- [x] **Hakan Serce** · 2026-12-09T10:30:06Z · c1
  no autoplay
  - **claude:b9a31f8c** · 2026-12-09T10:32:10Z · c3
    Done in 48d673d (decision 4, and T18). The host page never delegates `autoplay`, so the browser itself refuses a player that tries to start on its own, even with the provider’s `autoplay=1`. I checked this in both browsers. The facade’s click opens the player ready, and the reader’s press on its own play button plays it. That works without `autoplay` for YouTube, Spotify and SoundCloud in Chrome and WebKit, and for Vimeo in WebKit; headless Chrome refuses Vimeo’s protected video in every configuration.

## docs/embeds.md:65 · round 1 · t2
> 2. **The facade and the terms.** Spotify's "without alteration" and "obfuscate" and Vimeo's "obscure" don't speak of a placeholder before the player, and could be read against one. The proposal is a facade that doesn't look like their player (decision 5). Is that an accepted risk, or should those two packs show the player only after a plain "Load the Spotify player" link, or should we ask Spotify and Vimeo first?

- [x] **Hakan Serce** · 2026-12-09T10:30:53Z · c2
  let's accept the risk, we can deal with this if this becomes a problem
  - **claude:b9a31f8c** · 2026-12-09T10:32:11Z · c4
    Done in 48d673d (decision 5, and *Settled with the maintainer*): the facade doesn’t look like the provider’s player, nothing covers the player once it is open, and we deal with it if a provider objects.
