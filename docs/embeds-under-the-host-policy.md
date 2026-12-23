# Embeds under the host's policy: a player page

**Status: built (CMD-735 to CMD-737, 2026-12-14), option B, accepted in CR-498. The spike (CMD-734, [What was checked](#what-was-checked)) changed decision 3 (no `sandbox` in the player page's header); building it changed decision 2 (the player page asks for the page) and decision 3 (its policy in the page) ([What was built](#what-was-built)).** How a host whose page has the
policy CompMD gives it (`cspFor`) shows a provider's player, which today it can't. A change to [embeds](embeds.md),
decisions 1 and 3, keeping [the sandbox](running-components-in-the-sandbox.md)'s decision 10 and [hosting](hosting.md)'s
decisions 10 and 11 as they are.

## Decisions

1. **The host's page frames a player page of CompMD's, and the player page frames the provider's page.** The player page,
   `player.html`, is served with the frames, on the frames' origin, so the host's page's `frame-src` stays the frames'
   origin, as `cspFor` gives it, and `runCheck` stays as it is. A frame that navigates itself still reaches nothing but
   the frames' origin.
2. **The player page frames only the address its parent sends it, and only from its parent.** It takes no address from
   its own URL. Once it listens, it tells its parent so (`{ compmd: "player-ready" }`); it takes one message,
   `{ url, allow, title }`, accepted only when its `source` is `window.parent`, and only once; then it makes the
   provider's frame as the host's page made it before ([embeds](embeds.md), decision 3: the same `sandbox` flags,
   `allow`, `referrerpolicy`). The host's page answers only the word of a player page it made (the word's `source` is
   that frame's window), once, and sends only an address its checks passed (`providerPageOf`, the reader's
   confirmation): the checks stay where they are, in the host's page. (Changed in building: the host's page first sent
   the page on the frame's `load`, which WebKit delivers with the wrong `source` when the frames share the host page's
   origin; [What was built](#what-was-built).)
3. **The player page is a frame of the player's flags, not the frames' flags.** Its `iframe` has the player's `sandbox`
   (`allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation`) and the player's
   `allow`, since a nested frame gets at most what its parent has: with the frames' `allow-scripts` alone, the provider's
   page would have an opaque origin and draw nothing ([embeds](embeds.md), decision 1). Every server sends it the
   frames' headers without their `Content-Security-Policy`, the `sandbox allow-scripts` that would make it opaque
   (`frame_headers` in `compmd-host`, `contractHeadersOf` in `@compmd/sandbox/check`). Its policy is in the page, a
   `<meta>` tag written by the frames' build: `default-src 'none'`, its script from the frames' origin, and
   `frame-src https: http:`, the schemes a host may frame. It has no style sheet: its script styles the frame it makes.
   (Changed in building: a policy of its own in the header would need every server, static hosts' `_headers` too, to
   know the frames' sources; in the page, the build writes it once.) **No `sandbox` at all** (changed by the spike,
   CMD-734): WebKit refuses `allow-presentation` in a header with an error, and a header can't ask what the browser
   knows as the attribute's `supports` does; the `iframe`'s flags apply, and the page opened on its own has no parent to
   send it an address, so it frames nothing.
4. **Its policy is not the guard; the host's checks are.** A provider's page isn't under the player page's policy (a
   policy doesn't pass to a frame of another origin), and it has no data of the reader's but its address, which the host
   allowed. So `frame-src https:` there gives nothing away: what keeps an address the host didn't allow out is decision 2.
5. **A second origin for the frames is recommended, as [hosting](hosting.md) already does (H2), and a host with one
   origin works.** On one origin the player page is of the host's page's origin, with `allow-scripts` and
   `allow-same-origin`: it could reach the host's page. It runs only CompMD's few lines, which take nothing but the
   parent's message, so that is the cost of a bug in them, not a way in for a pack (below, P4).
6. **The spec doesn't change** (the maintainer, CR-498: no clarification that isn't needed). Spec §7.4 says the
   processor shows the page in the box, and §15 that the processor makes the page's frame outside the component's
   sandbox: the player page is the processor's. §15's "the host's page sends it the referrer only as its origin" limits
   what the provider learns, an origin and never the document's address; under B it gets an origin, the frames' (P6),
   so the rule holds.

## The problem

A host's page makes a provider's frame ([embeds](embeds.md), decision 1), so the page's `frame-src` must admit the
provider's origin, or the browser refuses the frame. The same `frame-src` is what keeps a component's frame that navigates
itself from carrying data to another origin in its URL: the browser checks a frame's every navigation against its parent's
`frame-src`, its own included ([the sandbox](running-components-in-the-sandbox.md), decision 10, threat T11). So:

- `cspFor` gives `frame-src` the frames' origin only ([hosting](hosting.md), decision 10), and the player is refused;
- a host that adds the providers' origins fails `runCheck` ([hosting](hosting.md), decision 11), and its check is right:
  every component, strict ones too, can now send data to those origins;
- a strict use's page, confirmed by the reader ([embeds](embeds.md), decision 6), can be at any `https:` address, which
  needs `frame-src https:`: no confinement at all. And a `network` of `https:` ([embeds](embeds.md), decision 15) needs the
  same.

CompMD's own website shows embeds only because it sets no policy. An app that shows documents its users write, the case
the sandbox exists for, can't have both: found there (2026-12-14), and the reason the embeds are held back in it.

## Options

| | Option | The host's `frame-src` | Strict confirmed pages | What a component can send, and where | Spec changes |
|---|---|---|---|---|---|
| A | **The host lists the providers' origins** in its page's policy, and `runCheck` allows them | the frames' origin and every origin a permissive pack's `network` names | can't work under a policy without `https:` | any component can navigate its own frame to any listed origin, with data in its URL: to a named provider, readable only where an attacker can see that provider's requests (an open redirect, pages users host on it); to `https:` or a Mastodon server, anywhere | **Breaks §15:** a strict component would reach the network (rule 2) and navigate (rule 4). Conforming would need those rules weakened, which takes away what strict means |
| B | **A player page between them** (proposed) | the frames' origin, unchanged | work, at any `https:` address the reader confirms | nothing new: a frame that navigates itself reaches the frames' origin only, the host's own server, as today | **None.** §15 holds as written: the processor makes the frame outside the component's sandbox, the provider's page can't reach the host's page, and it gets the referrer only as an origin (the frames', P6). A sentence naming who sends the referrer could be clarified, but its rule holds, so it isn't (decision 6) |
| C | **The player in a window of its own**, opened on the reader's click | unchanged | work | nothing new; but no player in the document, the embeds' point, and a window for each | **§7.4 and §15 change:** both say the page shows in the component's box, in its place |
| D | **The `csp` attribute or a fenced frame** | | | Chrome only; neither keeps a frame's own navigations from its parent's `frame-src` | none, but it doesn't meet the need |

A costs nothing to build and takes the confinement away exactly where the host listed most; C and D don't meet the need.
B is the usual answer (a page of the site's own in between, as sites that show others' content do) and keeps every rule
as it is. A is not only a risk: a processor doing it doesn't conform to §15.

## How it works

```mermaid
sequenceDiagram
  participant H as Host's page (app origin)
  participant P as player.html (frames' origin)
  participant V as Provider's page
  H->>H: frame(url, allow) from a component: providerPageOf, or the reader's confirmation
  H->>P: iframe src=player.html, the player's sandbox and allow
  P->>H: postMessage { compmd: "player-ready" }, once it listens
  H->>H: source is the frame H made, first word only
  H->>P: postMessage { url, allow, title }
  P->>P: source is window.parent, first message only
  P->>V: iframe src=url, the player's sandbox, allow, referrerpolicy
```

- **The page**: `frames/<hash>/player.html`, its policy in a `<meta>` tag, with one script (`src/player/player.ts`):
  it listens, tells its parent, and on the first message from `window.parent` checks that `url` is `https:` or `http:`
  and `allow` a list of strings, makes the frame, and stops listening.
- **The host's page** (`player-frame.ts`): `playerFrame` makes the frame of `player.html` instead of the provider's, and
  answers its word with the page (`answerWhenReady`); the rest (the box, the facade, the use changing, expand and zoom)
  is unchanged, since they act on the outer frame.
- **`respond` and the adapters** ([hosting](hosting.md), decision 8): `player.html` at the root of the frames' build
  with the frames' headers but their `Content-Security-Policy` (`frame_headers`); every other file as before, a pack's
  `player.html` too. Vite's dev server and preview, `cblo dev`, the Tauri plugin and the Developer's Guide's
  other-hosts server do the same. `_headers` for static hosts ends with a rule for `frames/:hash/player.html` that
  takes the policy off (`! Content-Security-Policy`), which Cloudflare documents; Netlify documents no such rule, so
  there the player page keeps the frames' `sandbox` and embeds draw nothing, which the hosting check reports.
- **`runCheck`** (decision 11): a check that `player.html` is served with the frames' headers but their policy, and
  that a page it frames has an origin of its own (a page of the check's, on the frames' origin, standing in for a
  provider: the check reaches no outside site).

## Threats

| | Threat | What stops it |
|---|---|---|
| P1 | A component's frame navigates itself to `player.html`, with data in its URL | The URL goes to the frames' origin, the host's own server, as any self-navigation does today. The page loaded keeps the component's frame's flags, `allow-scripts` alone, so it is opaque; and the host's page never sends it an address: it answers only the word of a player page it made, from that frame's window, and a component frame that loaded anything else is given its own document again (T11). |
| P2 | A component's frame sends a player page an address | The player page takes a message only from `window.parent`, the host's page. A component's frame is a sibling (or, for strict code, a frame inside one, which can't reach it). |
| P3 | A player page is given an address the host didn't allow | The host's page sends only what its checks passed, as it frames today; the player page's own check (`https:` or `http:`) is a second line, not the first. |
| P4 | On a host with one origin, the player page is of the host's page's origin, with scripts and its origin | It can reach the host's page, so a bug in its few lines is a bug in the host's page; it takes nothing but the parent's message. No pack code runs in it, and the provider's page is of another origin. Chrome may warn in the console about a frame with both flags of its parent's origin: the checks must not count that warning as a failure (spike, item 5). A second origin for the frames takes P4 away (decision 5). |
| P5 | The provider's page navigates the player page or the host's page | Its frame is sandboxed without `allow-top-navigation`: a sandboxed frame navigates only itself and its own frames. |
| P6 | The provider sees a different referrer | It sees the frames' origin, not the host's page's. On a host with one origin that is the same site. On a second origin, a provider that checks where it is embedded (YouTube refuses a player with no referrer; Vimeo's private videos list domains) sees the frames' origin: to check per provider in the spike, and said in the hosting guide. |

## To check before building (a spike)

The spike is CMD-734, once this design is accepted. It checks what this design takes from the browsers' rules and hasn't
run, in Chrome and WebKit, with each provider's real player (as [embeds](embeds.md)' *What was checked* did), on a host
with one origin and on one with a second origin for the frames:

1. A provider's page two frames down, under the player's flags at both, draws and plays, for each provider of decision 14
   and `embed-page`.
2. The host's page with `cspFor`'s policy refuses a component frame's navigation to another origin, and loads
   `player.html`; `player.html`'s `frame-src https:` lets the provider's page in.
3. A component's frame that navigates itself to `player.html` gets no address (P1), and a message from a sibling is
   ignored (P2).
4. The referrer each provider sees, and whether any refuses it (P6); expand, zoom and fullscreen through two frames.
5. The console: what Chrome logs for P4, so the checks expect it.

What it gives, at the least:

- **Analysis results**, here: a section *What was checked*, a row for each item, provider and browser, with what happened
  and its evidence; each threat, P1 to P6, confirmed or not; and what this design got wrong, changed to match, with its
  status saying so.
- **A recommendation**: build B as designed, build it changed (how), or not (why), for the maintainer to decide.
- **The implementation tasks**, once the maintainer decides: at least the sandbox's `playerFrame` and the player page,
  `respond` and each adapter (`@compmd/vite` and its `_headers`, the Tauri plugin), the check (`runCheck`), the hosting
  guide and [embeds](embeds.md), each with its tests, and CompMD's release task.
- **The harness**, kept in `spikes/embeds-player-page/` with a README saying how to run it.

## What was checked

The spike (CMD-734, 2026-12-14), in [`spikes/embeds-player-page/`](../spikes/embeds-player-page/README.md): the installed
Chrome and Playwright's WebKit, headless, one page at a time, each provider's real player at the address its pack asks
for. Three setups: the frames on the host's own origin (*one origin*), on a second origin (*second origin*, another port
of `localhost`: another origin, the same site), and the control, a host's page with no policy framing the provider's page
itself, as the sandbox does today (*today*). Each run's output is in `results/` (its screenshots, which show the providers' content, are not committed).

**The host's policy and the threats**, the same in both browsers and both setups:

| Item | What happened |
|---|---|
| 2: a component's frame navigates itself to another origin | refused by the host's `frame-src` (Chrome: "Framing … violates … frame-src"; WebKit: "Refused to load … frame-src"); the frame stays at its own document |
| 2: the host's page loads `player.html` | loaded, under `frame-src` of the frames' origin alone |
| P1: a component's frame navigates itself to `player.html?url=…` | it loads, with an opaque origin (`origin` is `"null"`), and frames nothing |
| P2: a component's frame sends a player page `{ url }` | refused: the player page logs a message not from its parent, and frames nothing |
| P5 | not run: a sandboxed frame without `allow-top-navigation` can't navigate its parent (the browsers' rule); no provider tried |

**The providers, two frames down**, each the same through the player page, on either origin, as today:

| Provider | Chrome | WebKit |
|---|---|---|
| YouTube | draws, plays on the reader's click | draws, plays on the reader's click |
| Vimeo | draws, plays on the reader's click | draws a still, doesn't play after one click; the same today (Vimeo's own script errors) |
| Spotify, SoundCloud | draw | draw |
| CodePen | refused (403, then `X-Frame-Options`); the same today: CodePen refuses headless Chrome ([embeds](embeds.md)) | draws |
| Bluesky, X, Instagram, Mastodon | draw | draw |
| A page of any site (`embed-page`, compmd.dev) | draws | draws |

- **Item 4, the referrer (P6):** every provider sees the player page's origin: the host's on one origin, the frames' on a
  second (`http://localhost:4812/`), the host's today. None refused it. A provider that checks where it is embedded, on a
  real second site, isn't covered: it would see that site.
- **Item 4, fullscreen:** `document.fullscreenEnabled` is true in every media player through both frames, in both
  browsers, so `allow` passes down; false in the posts and pages, which ask for no feature. Expand and zoom act on the
  outer frame, which the host's page owns as today: not run.
- **Item 5, the console (P4):** Chrome, on one origin only, logs once per player page "An iframe which has both
  allow-scripts and allow-same-origin for its sandbox attribute can escape its sandboxing"; not with a second origin,
  not in WebKit. WebKit logs once per player page "Refused to apply a stylesheet because its hash, its nonce, or
  'unsafe-inline' appears in neither the style-src directive nor the default-src directive", with or without the page's
  own style sheet; not today. Not explained; the player draws, fills its box and plays all the same. The providers' own
  errors (Mastodon's 55, Instagram's) are the same as today.
- **Decision 3 changed:** the first run served the player page with the player's `sandbox` in its header, and WebKit
  refused `allow-presentation` there with an error on every page. Without a `sandbox` in the header, nothing else
  changed.
- **Not checked:** play on Spotify, SoundCloud and the posts (they drew; their play isn't a `video` element the spike
  reads); a real second site, in another process; a custom scheme (a desktop app's), where `'self'` is the case
  [hosting](hosting.md) decision 3 covers (its referrer was checked later: [YouTube in a desktop app on WebKit](#youtube-in-a-desktop-app-on-webkit)).

**Recommendation: build B, with decision 3 as changed.** The player page keeps the host's `frame-src` and `runCheck` as
they are, every threat it was checked against held, and every provider shows as it does today, in both browsers. For the
implementation: the checks must expect Chrome's warning on a host with one origin (P4), WebKit's style sheet line is
found or explained by its browser tests before it ships, and the hosting guide says what a provider sees as the referrer.

## What was built

CMD-735 to CMD-737 (2026-12-14), as planned below, with three changes:

- **The player page asks for the page (decision 2).** In WebKit, with the frames on the host page's origin (an app's
  `/compmd/`, `compmd-pack preview`), a message the host's page posted from the player frame's `load` listener arrived
  with `event.source` set to the player page's own window, not its parent's, so the player page refused it and drew
  nothing; Chrome, and both browsers on a second origin, were right. The spike's host page also posted on `load` and drew
  in WebKit on one origin; what differs between its pages and the sandbox's isn't known, and the handshake doesn't
  depend on it. Now the player page posts `{ compmd: "player-ready" }` to its parent once it listens, and the host's page
  answers only that word from the frame it made (`answerWhenReady`), the usual handshake between a page and a frame it
  loads. The sandbox's browser tests run the host's `playerFrame` on both origins in both browsers; with the old post
  put back, the shared-origin test fails in WebKit.
- **Its policy is in the page (decision 3),** a `<meta>` tag, and its servers only leave out the frames' policy.
- **The checks of the provider's frame** in the embed packs' tests read it inside the player page
  (`providerFrame` and `providerFrameCount` in `@compmd/pack/test-page`).

What the spike left to find:

- **WebKit's "Refused to apply a stylesheet" line** doesn't show: the built page has no style sheet, and its script
  styles the frame it makes. The sandbox's browser test of the player page on a second origin finds nothing logged, in
  Chrome or WebKit.
- **Chrome's warning on one origin (P4)** still shows. The hosting check doesn't read the console, and the sandbox's
  console test runs on a second origin.

## YouTube in a desktop app on WebKit

**Status: built (CMD-817, 2026-12-22), accepted in CR-587 (2026-12-23): A, chosen by the maintainer, with C as its fallback for YouTube alone ([What was built for it](#what-was-built-for-it)). The approach was checked on macOS (below); the finished code was tried on Linux only.** In a Tauri app on Linux, a YouTube embed shows *Video player configuration error, Error 153*: YouTube refuses a player that is sent no referrer, and WebKit sends none from the frames' custom scheme, `compmd://localhost`. On Windows the frames are on `http://compmd.localhost`, and the video plays.

**What was tried**, once each, in WebKitGTK 2.52.6, with a small program that registers the schemes as Tauri's webview library does and nests the pages as the sandbox does (the app's page, the player page, the provider's). It set no content security policy, and it isn't the plugin's example app.

| The player page | What the provider gets | YouTube |
|---|---|---|
| on `compmd://localhost`, `referrerpolicy` as today | no referrer | Error 153 |
| the same, with `referrerpolicy="unsafe-url"` | no referrer | not tried: nothing changed |
| the same, with YouTube's `origin` and `widget_referrer` parameters | no referrer | Error 153 |
| on `http://localhost:4270` | `http://localhost:4270/` | loads, ready to play |

So neither the pack nor the frame's attributes can fix it: the player page has to be on an `http` or `https` origin. macOS is the same (27.2.1, WebKit 22625.2.8, checked by the maintainer with [`spikes/youtube-on-macos/check.sh`](../spikes/youtube-on-macos/check.sh)): on the scheme YouTube gets no referrer and doesn't play; on `http://127.0.0.1:4270` and `http://localhost:4270` it gets that origin and plays.

| | A. `player.html` from the app, on a loopback address | B. `player.html` on a website | C. A link in its place |
|---|---|---|---|
| How | the Tauri plugin serves this page and the frames' scripts, which it loads, on `127.0.0.1`, at a port the app names; every other frame stays on the scheme | the host names an `https` page of its own, or CompMD's website has one | on a custom scheme, the box says the video can't play here, with a link that opens it in the browser |
| The video plays in the document | yes | yes | no |
| The app's `frame-src` | gains that one address and port | gains that site | unchanged |
| What a component's frame could reach by navigating itself | that port on the reader's own machine | that site, with data in the address: **strict code reaches the network, which spec §15 forbids** | nothing new |
| Costs | a port open while the app runs, which other programs on the machine can read (CompMD's own public files); a port in use means C | a site every reader's app depends on, and which sees each embed opened | none |

**Chosen: A, turned on by the app, with C where it is off or its port is taken.** A keeps everything on the reader's machine, and C replaces an error the reader can't act on. C is for YouTube alone (the maintainer, 2026-12-22): the other providers play without a referrer, and keep playing as before.

### What was built for it

1. **The app turns it on, naming the port:** `tauri_plugin_compmd::init_with_player(bundle, 4270)` in place of `init(bundle)`. The app names it because its page's policy does too: `frame-src` gains `http://127.0.0.1:4270/` (`cspFor`'s third argument). Off by default: a port is opened only for an app that asks.
2. **What is served there** is `frames/<hash>/player.html` and the frames' scripts, through `respond`, with the contract's headers; anything else is refused, and so is a request whose `Host` isn't that address. Never a document, a pack or a component's frame.
3. **On Windows and Android no port is opened:** the scheme is served over http there, and YouTube gets its referrer.
4. **The page learns the address from the plugin,** beside the origin: `globalThis.__COMPMD__ = { origin, player }`. The sandbox frames every provider's player page there when it is given (`playerAddress`).
5. **Without it** (the app doesn't ask, or another program has the port), a page of a site known to refuse a player without a referrer (`youtube.com`, `youtube-nocookie.com`) isn't framed on a scheme: the box shows the host's notice with the use's fallback, the link to the video. The list is the sandbox's, so no pack and nothing in the spec changes. An app reads whether it is served from `app.compmd().player()`.

Tried in the example app on Linux, once, with a script pressing play: on the scheme, Error 153; on `http://127.0.0.1:4270`, 9 seconds played.

## Implementation plan

No new component and no pack change: the ten embed packs call `context.frame` as now. What changes is CompMD's own
code: one new file in the frames' bundle, `player.html`, and the code that makes and serves it. Three tasks.

| Task | Name | Changes | New |
|---|---|---|---|
| CMD-735 | Embeds under the host’s policy: the sandbox frames a provider’s page through player.html | `src/player-frame.ts`: frames `player.html` and posts it `{ url, allow }`, in place of framing the provider's page. `scripts/frames.ts`: builds `player.html` into the bundle. `src/check/contract.ts` and `src/check/check.ts`: `player.html`'s own headers, and the check checks them. Tests: `test/provider-pages.test.ts`, two frames down, and the spike's P1, P2 and navigation checks, in Chrome and WebKit, the console clean but for Chrome's warning on one origin (WebKit's style sheet line found or explained here) | `src/player/` (the page's script and style sheet) |
| CMD-736 | Embeds under the host’s policy: every server sends player.html its own headers | `npm-packages/vite/src/headers.ts` (dev, preview, `_headers`), `crates/host/src/headers.rs` (`respond`), `npm-packages/host-js/src/lib.rs`, `npm-packages/blog/src/serve.ts`, `crates/tauri/`; each one's tests, and the language server's preview test (`crates/lsp/src/preview/tests/page.rs`: it serves the frames through `respond`, so it needs no code change) | none |
| CMD-737 | Embeds under the host’s policy: the designs and the Developer’s Guide say how player.html is served | [embeds](embeds.md) decisions 1 and 3; [hosting](hosting.md): a page on the frames' origin takes input only from its parent; the Developer's Guide, chapter 11 (*Serving `compmd/`*, *Host mode*) and chapter 18 (*The server*, *The hosting check*, *Frames a host builds itself*) | none |

## Not in this design

- Trusted components, which make their own frames ([embeds](embeds.md), decision 2).
- Frame mode, where an embed shows its fallback ([embeds](embeds.md), decision 8).
- A provider's height (decision 14 keeps a fixed one).
