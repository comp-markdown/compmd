# Embeds: a provider's player in a document

**Status: proposed (2026-12-09), for review with the maintainer (CMD-332); checked in Chrome and WebKit the same day ([What was checked](#what-was-checked)).** How the embeds of [the first components](first-components.md#embeds) (YouTube, Spotify, Vimeo, SoundCloud, a Bluesky or X post, CodePen) show a provider's player without leaving the sandbox's threat model: the facade the reader clicks, who makes the player's frame, what a pack is given for it, and what the providers' terms say. It closes G2 of that design.

## Decisions (proposed)

1. **The host's page makes the player's frame, never the pack's frame.** A frame's `sandbox` flags pass down to every frame inside it, and a nested frame can't loosen them. The sandbox's frames are `sandbox="allow-scripts"`, so a player nested in a permissive frame runs with an opaque origin: YouTube, Vimeo, SoundCloud, Bluesky and X draw nothing that way, in both browsers (only Spotify and CodePen work). Giving the permissive frame `allow-same-origin` would make them work, and would give every permissive pack's code the frames' own origin, its storage shared between packs, and a frame able to lift its own sandbox wherever the frames share the host's origin. So a permissive frame stays as it is, nesting `strict.html` only (threat T6), and asks its parent for the player.
2. **A component asks with `frame(url)`, a new function of the host contract** (spec §7.4), which spec §7.4 already foresees: a `url` param's address "a component shows … in a frame of its own, which only a permissive or trusted component can open". The host's page opens the frame in the use's box, in place of the component's own frame, only when all three hold, checked by the host's page and not by the pack:
   - **the use is permissive** (or trusted): a strict frame's ask is refused;
   - **the address's origin is one the configuration lists for the pack**, in its `network`, as for the pack's requests (spec §15): a frame is the network to that origin. No new configuration key;
   - **the reader has just clicked**: the host's page reads `navigator.userActivation.isActive` when the ask arrives. A click in the component's frame activates its parent too; an ask made without one finds it `false` (checked in both browsers). So no provider hears of a reader before the reader clicks, whatever the pack's code does.
3. **The player's frame is the provider's page, with its own origin and little else:** `sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"`, `referrerpolicy="strict-origin-when-cross-origin"`, and `allow` from the component's ask, kept to the features a player uses (`autoplay`, `encrypted-media`, `fullscreen`, `picture-in-picture`, `clipboard-write`, `web-share`, `accelerometer`, `gyroscope`) and dropping the rest. `allow-same-origin` gives a provider's page its own origin, as any embed in a web page has, and nothing of the host's, which is another origin. It can't navigate the host's page (no `allow-top-navigation`), submit forms or open dialogs; it can open a window on the reader's click in it ("Watch on YouTube").
4. **Nothing plays before the reader clicks; one click plays where the browser allows it.** The facade's button is the reader's click (decision 2). The component then asks for the player with the provider's own autoplay parameter (`autoplay=1`, `auto_play=true`), and the host's page passes on `autoplay`. In Chrome the video then plays on that one click; in WebKit the player opens ready and plays on a click on its own button, since Safari doesn't let a click in one frame start sound in a frame made after it. With no click, both browsers refuse to play (`NotAllowedError`), the autoplay parameter and `autoplay` notwithstanding. (Question 1.)
5. **The facade shows what the author wrote, and nothing of the provider's.** The label, the provider's name, and a button. No title, thumbnail or artwork is fetched before the click, since fetching it would tell the provider of the reader. The facade doesn't imitate the provider's own play button or logo, and once the player opens nothing covers it. (The providers' terms, below, and question 2.)
6. **In frame mode an embed shows its fallback, the link,** as every permissive use does there ([running components](running-components-in-the-sandbox.md), decision 4): the page's frame is strict, and a strict frame can't ask for a player.
7. **The embeds share one library pack,** `@comp-markdown/embed`: the facade, the ask, and each provider's share-URL parsing, as decision 10 of the first components has it. Each provider is a pack of its own, listed permissive with its origin.

## The terms of the providers

Read on 2026-12-09. None of the four speaks of a facade that loads the provider's unchanged player on a click, and none speaks of fetching ahead.

| Provider | What applies | Reading |
|---|---|---|
| YouTube | API Services Terms III.F.2.a, III.F.3.b, III.I.6 (in [the first components](first-components.md#embeds)) | A player opened by its play button, unchanged, and shown as YouTube's: a facade that opens it on a click does both. |
| Spotify | [Widget Terms](https://developer.spotify.com/documentation/embeds/terms) IV, Widgets Restrictions (a): "display the Spotify Widgets in the form made available by Spotify, without alteration"; (b): "shall not obfuscate the Spotify Widgets in any way"; Content Restrictions (c): no local caching | The player loads as Spotify makes it. A facade before it isn't the widget altered, but it could be read as obfuscating it: the closest of the four. |
| Vimeo | [Developer Addendum](https://vimeo.com/legal/service-terms/api) (March 2026) 3.4: "may not modify, obscure, or interfere with any element of our embeddable video player" | The player loads unchanged and nothing covers it once open. A placeholder before it could be read as "obscuring" it; the clause doesn't say. Vimeo's own player SDK documents loading the player later (`data-vimeo-defer`) for a lightbox opened from a thumbnail. |
| SoundCloud | [API Terms](https://developers.soundcloud.com/docs/api/terms-of-use) 08, Attribution: when "displaying or streaming User Content", credit the uploader and SoundCloud and link back | The terms don't speak of the widget. The facade shows the author's label, not SoundCloud's content; the widget, once open, carries SoundCloud's own credits. |

Bluesky, X and CodePen were not read: their embeds show a post or a pen, with no player terms of the kind.

## Threat model

What the sandbox's [threat model](running-components-in-the-sandbox.md#threat-model) gains, each a browser test in Chrome and WebKit:

| # | Threat | Stopped by |
|---|---|---|
| T13 | A pack opens a frame to an origin it isn't given | the host's page opens only an origin in the pack's `network` (decision 2) |
| T14 | A pack opens the player as the page loads, so the provider learns of every reader | the host's page opens it only with the reader's activation (decision 2) |
| T15 | Strict code asks for a frame | the host's page refuses an ask from a strict use; a permissive frame never passes one on from its strict children, which ask their parent, the permissive frame, and it has no `frame` to give |
| T16 | The provider's page reaches the host's page: navigates it, reads it, opens windows on its own | its own origin, another than the host's; no `allow-top-navigation`; a window only on the reader's click in it (`allow-popups`) |
| T17 | A pack puts data in the player's address | accepted: a pack given an origin can send that origin what it has, as with its requests (spec §15). Its params are all it has. |

Not changed: a permissive frame still nests `strict.html` only (T6), its policy is the same, and a pack's code never runs outside its frame.

## What was checked

A harness like the sandbox's frames: a host's page on one origin, a frame on another with `sandbox="allow-scripts"` and a policy as a permissive frame's, and each provider's real player, opened by a click on a facade in the frame, in Chrome and WebKit (Playwright, 2026-12-09). Each player's `play()` was recorded with its outcome in every frame.

| | Player nested in the sandboxed frame | Player framed by the host's page (decisions 1 to 3) |
|---|---|---|
| YouTube, Vimeo, SoundCloud | draws nothing | works, as unsandboxed |
| Bluesky, X | draws nothing | works |
| Spotify | works | works |
| CodePen | WebKit works; Chrome refuses it everywhere | the same |
| Played with no click | — | refused in both (`NotAllowedError`) |
| One click (facade, with the autoplay parameter) | — | Chrome plays YouTube and SoundCloud; WebKit refuses, and plays on the player's own button |
| Two clicks (facade, then the player's button) | — | plays in both, every media provider |
| The reader's click seen by the host's page | — | `true` after the facade's click, `false` without one, in both |

Vimeo in headless Chrome shows "Rights issue" in every configuration, the unsandboxed one too, as CodePen refuses headless Chrome: both are the test browser's, not the sandbox's. Spotify has no autoplay parameter, so it always takes the player's own button.

## Questions for the maintainer

1. **One click, or always two?** The proposal (decision 4) plays on the facade's click where the browser allows it (Chrome), and needs the player's own button in Safari. Or never pass the autoplay parameter: the facade opens the player, and the reader always presses its play button, the same in every browser.
2. **The facade and the terms.** Spotify's "without alteration" and "obfuscate" and Vimeo's "obscure" don't speak of a placeholder before the player, and could be read against one. The proposal is a facade that doesn't look like their player (decision 5). Is that an accepted risk, or should those two packs show the player only after a plain "Load the Spotify player" link, or should we ask Spotify and Vimeo first?

## What changes

- **Spec:** §7.4, `frame(url, allow)` in the host contract, for permissive and trusted components; §15, a permissive pack's origins framed on the reader's action. With a changelog entry. (Conformance cases test what a processor writes, and this is a browser's behaviour; the sandbox's browser tests cover it.)
- **`npm-packages/sandbox`:** the `frame` message from a permissive frame (protocol version 7, still unreleased), the host's page checking and opening it, the browser tests T13 to T17; [the protocol](sandbox-protocol.md) and [running components](running-components-in-the-sandbox.md) updated.
- **`compmd-packs/embed`:** the library pack, with the facade, the ask and the URL parsers; then each provider's pack, a task of its own (CMD-333 to CMD-339).
- [The first components](first-components.md), G2 closed with a pointer here.
