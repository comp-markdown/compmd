# Embeds: a provider's player in a document

**Status: accepted (CR-415, 2026-12-09), being implemented (CMD-332); checked in Chrome and WebKit ([What was checked](#what-was-checked)); its two questions settled with the maintainer in CR-415 (no autoplay, the terms' risk accepted), and four more while building (2026-12-10, [below](#settled-with-the-maintainer-cr-415)).** How the embeds of [the first components](first-components.md#embeds) (YouTube, Spotify, Vimeo, SoundCloud, a Bluesky or X post, CodePen) show a provider's player without leaving the sandbox's threat model: the facade the reader clicks, who makes the player's frame, what a pack is given for it, and what the providers' terms say. It closes G2 of that design.

## Decisions

1. **The host's page makes the player's frame, never the pack's frame.** A frame's `sandbox` flags pass down to every frame inside it, and a nested frame can't loosen them. The sandbox's frames are `sandbox="allow-scripts"`, so a player nested in a permissive frame runs with an opaque origin: YouTube, Vimeo, SoundCloud, Bluesky and X draw nothing that way, in both browsers (only Spotify and CodePen work). Giving the permissive frame `allow-same-origin` would make them work, and would give every permissive pack's code the frames' own origin, its storage shared between packs, and a frame able to lift its own sandbox wherever the frames share the host's origin. So a permissive frame stays as it is, nesting `strict.html` only (threat T6), and asks its parent for the player.
2. **A component asks with `frame(url, allow)`, a new function of the host contract** (spec §7.4), which spec §7.4 already foresees: a `url` param's address "a component shows … in a frame of its own, which only a permissive or trusted component can open". The host's page opens the frame in the use's box, in place of the component's own frame, only when all three hold, checked by the host's page and not by the pack:
   - **the use is permissive**: a strict use's ask is refused (decision 6). A trusted component runs in the host's page and makes its own frames, so it has no need of `frame`, and its ask is dropped: one rule, a page opens only for an origin the configuration gives (settled with the maintainer, 2026-12-10);
   - **the address's origin is one the configuration lists for the pack**, in its `network`, as for the pack's requests (spec §15): a frame is the network to that origin. No new configuration key;
   - **the reader has just clicked in the component's box**: the host's page has the reader's activation (`navigator.userActivation.isActive`), and the component's frame has the page's focus (`activeElement` of the frame's root: the document, or the shadow root a host renders into, whose document's own `activeElement` is the shadow's host). The activation alone isn't enough: the host's page counts any click on it, in any frame, for a few seconds, so a pack asking every moment would be granted the reader's first click on anything else (found by the browser tests, 2026-12-10). A click in a frame gives that frame the focus, and a click on the host's own text takes it to the body (checked in both browsers). So no provider hears of a reader who didn't click its embed, whatever the pack's code does. `open` and `expand` take the same check, as spec §7.4 already said they should (settled with the maintainer, 2026-12-10).
3. **The player's frame is the provider's page, with its own origin and little else:** `sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"` (`allow-presentation` only where the browser knows it: WebKit doesn't, and logs an error for it), `referrerpolicy="strict-origin-when-cross-origin"`, and `allow` from the component's ask, kept to the features a player uses (`encrypted-media`, `fullscreen`, `picture-in-picture`, `clipboard-write`, `web-share`, `accelerometer`, `gyroscope`) and dropping the rest, `autoplay` always (decision 4). `allow-same-origin` gives a provider's page its own origin, as any embed in a web page has, and nothing of the host's, which is another origin. It can't navigate the host's page (no `allow-top-navigation`), submit forms or open dialogs; it can open a window on the reader's click in it ("Watch on YouTube").
4. **No autoplay: the player plays when the reader presses its own play button** (settled with the maintainer, CR-415 c1). The facade's click opens the player, ready; a press on the player's button plays it, as the music packs play on their button. The host's page never delegates `autoplay`, so the browser itself refuses a player that tries to start on its own (`NotAllowedError`, checked in both browsers, the provider's `autoplay=1` included), and the component passes no autoplay parameter. The player's own button plays without it, in both browsers.
5. **The facade shows what the author wrote, and nothing of the provider's.** The label, the provider's name, and a button. No title, thumbnail or artwork is fetched before the click, since fetching it would tell the provider of the reader. The facade doesn't imitate the provider's own play button or logo, and once the player opens nothing covers it. The terms' risk (below) is accepted, and dealt with if a provider objects (settled with the maintainer, CR-415 c2).
6. **A refused ask shows the host's line and the use's fallback, never the address the component gave** (settled with the maintainer, 2026-12-10). On the reader's click in the box, an ask the host won't frame (a strict use's, or one for an origin the pack isn't given) covers the component with "This can't open here:" and a copy of the use's fallback, which for an embed is the author's link. The address the component gave is never shown or offered: a strict component could put what it was given into it, and one click by the reader would send it out, which strict exists to prevent. An ask with no click shows nothing, so a component can't fill its box with the notice. No diagnostic: the refusal is the configuration's, not an error.
7. **The use changing puts the component back.** The player, or the notice, stays while the reader watches, and goes when the use changes: its params, its slots, an input a param is bound to (a reader picking another video), or its code. The component's frame stays in the box, hidden, and keeps its state for then. Another input of the document changing leaves it.
8. **In frame mode an embed shows its fallback, the link,** as every permissive use does there ([running components](running-components-in-the-sandbox.md), decision 4): the page's frame is strict, and a strict frame can't ask for a player.
9. **The address is a declared `url` param, and the fallback links it** (settled with the maintainer, 2026-12-10): `:: embed-youtube[[Talk: CompMD in ten minutes](https://youtu.be/M7lc1UVf-VE)]{url="https://youtu.be/M7lc1UVf-VE"}`. The processor checks the param as a destination; the fallback is what a plain Markdown renderer, frame mode and a refused ask show, a link the reader can follow. A strict or permissive component gets the address with no question about its origin (settled with the maintainer, 2026-12-10): nothing is fetched from it until the reader's click in the box, and the question would name an origin the player often isn't on (`youtu.be` for `www.youtube-nocookie.com`). A trusted component, which makes its own frames, still gets it only once the reader allows its origin.
10. **The embeds share one private package, `@comp-markdown/embed` in `compmd-packs/embed`, which each provider's pack bundles** (2026-12-10, while building): the facade and the ask, `embed(provider)`. Each provider is a pack of its own, listed permissive with its origin, with its share links' parser, its player's features and size, the `Provider` it gives `embed`. Not a library pack: a library pack holds one npm library, at that library's version, for a sandbox to load once (the registry companion, section 5), and the facade is a few hundred bytes of CompMD's own. Bundled, it needs no spec change, no release of its own and no version to match, and a fix reaches each pack with its next version. The release tools skip a private package in `compmd-packs/`.
11. **On paper an embed prints its fallback, the author's link** (2026-12-10, while building): each provider's signature says `print: fallback` (spec §7.3, §14), as the spec has it for a video. The box is hidden on paper, the facade or the player in it, so what prints never depends on what the reader opened.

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
| T15 | A pack opens a frame to an origin it isn't given | the host's page opens only an origin in the pack's `network` (decision 2), and shows its notice instead (decision 6) |
| T16 | A pack opens the player without the reader's click on it: as the page loads, or on the reader's click on something else | the host's page opens it only on the reader's click in the component's own frame: its activation, and the frame's focus (decision 2) |
| T17 | Strict code asks for a frame | the host's page refuses an ask from a strict use, with its notice; a permissive frame never passes one on from its strict children, which ask their parent, the permissive frame, and it has no `frame` to give |
| T18 | The provider's page reaches the host's page: navigates it, reads it, opens windows on its own | its own origin, another than the host's; no `allow-top-navigation`; a window only on the reader's click in it (`allow-popups`) |
| T19 | A pack puts data in the player's address | accepted for a permissive pack: a pack given an origin can send that origin what it has, as with its requests (spec §15), and its params are all it has. A refused ask's address is never shown to the reader (decision 6), so a strict pack's can't leave by a click. |
| T20 | A player starts on its own, or a pack asks for one with the provider's autoplay parameter | the host's page never delegates `autoplay`, so the browser refuses it |

The sandbox's own threats are T1 to T14, so these go on from T15.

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
| One click (facade, with the autoplay parameter), `autoplay` delegated | — | Chrome plays YouTube and SoundCloud; WebKit refuses |
| The same, `autoplay` not delegated (decision 4) | — | refused in both |
| Two clicks (facade, then the player's button), `autoplay` not delegated | — | plays in both, every media provider |
| The reader's click seen by the host's page | — | `true` after the facade's click, `false` without one, in both; but `true` too for a few seconds after a click anywhere else on the page (2026-12-10) |
| The page's focus after a click | — | the clicked frame after a click in it, the body after a click on the host's text, in both (2026-12-10) |

Vimeo in headless Chrome shows "Rights issue" in every configuration, the unsandboxed one too, as CodePen refuses headless Chrome: both are the test browser's, not the sandbox's. Spotify has no autoplay parameter, so it always takes the player's own button.

## Settled with the maintainer (CR-415)

1. **No autoplay** (c1): the facade opens the player, and the reader presses its play button, in every browser (decision 4).
2. **The terms' risk is accepted** (c2): a facade that doesn't look like the provider's player, dealt with if a provider objects (decision 5).

Then, while building (2026-12-10): `frame` for permissive packs only, the click in the component's own frame for `frame`, `open` and `expand` (decision 2), a refused ask's notice (decision 6), and the address as a declared `url` param, given with no question about its origin (decision 9). Decided while building, for the review: the shared code as a private package each pack bundles rather than a library pack (decision 10), and an embed printing its fallback (decision 11).

## What changes

- **Spec:** §7.4, `frame(url, allow)` in the host contract, for permissive components; §15, a permissive pack's origins framed on the reader's click in the component's box. With a changelog entry. (Conformance cases test what a processor writes, and this is a browser's behaviour; the sandbox's browser tests cover it.)
- **`@compmd/render` and `@compmd/pack`:** `frame` in the component's context, and the testing kit's `frames`.
- **`npm-packages/sandbox`:** the `frame` message from a use frame (protocol version 7, still unreleased), the host's page checking it and opening the page or its notice, `open` and `expand` checked the same way, the browser tests T15 to T20; [the protocol](sandbox-protocol.md) and [running components](running-components-in-the-sandbox.md) updated.
- **`compmd-packs/embed`:** the private package with the facade and the ask (decision 10); then each provider's pack, with its URL parser, a task of its own (CMD-333 to CMD-339).
- **`tools/packs`:** the release tools skip a private package in `compmd-packs/`.
- [The first components](first-components.md), G2 closed with a pointer here.
