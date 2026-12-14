# Embeds under the host's policy: a player page

**Status: accepted (CR-498, 2026-12-14), option B; checked by the spike (CMD-734, [What was checked](#what-was-checked)), which changed decision 3 (no `sandbox` in the player page's header); its recommendation, to build it in five tasks ([Implementation plan](#implementation-plan)), waits for the maintainer; nothing built.** How a host whose page has the
policy CompMD gives it (`cspFor`) shows a provider's player, which today it can't. A change to [embeds](embeds.md),
decisions 1 and 3, keeping [the sandbox](running-components-in-the-sandbox.md)'s decision 10 and [hosting](hosting.md)'s
decisions 10 and 11 as they are.

## Decisions, proposed

1. **The host's page frames a player page of CompMD's, and the player page frames the provider's page.** The player page,
   `player.html`, is served with the frames, on the frames' origin, so the host's page's `frame-src` stays the frames'
   origin, as `cspFor` gives it, and `runCheck` stays as it is. A frame that navigates itself still reaches nothing but
   the frames' origin.
2. **The player page frames only the address its parent sends it, and only from its parent.** It takes no address from
   its own URL. It listens for one message, `{ url, allow }`, accepted only when its `source` is `window.parent`, and
   only once; then it makes the provider's frame as the host's page makes it today ([embeds](embeds.md), decision 3:
   the same `sandbox` flags, `allow`, `referrerpolicy`). The host's page sends it only to a player page it made, after
   the load it started, and only an address its checks passed (`providerPageOf`, the reader's confirmation): the checks
   stay where they are, in the host's page.
3. **The player page is a frame of the player's flags, not the frames' flags.** Its `iframe` has the player's `sandbox`
   (`allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation`) and the player's
   `allow`, since a nested frame gets at most what its parent has: with the frames' `allow-scripts` alone, the provider's
   page would have an opaque origin and draw nothing ([embeds](embeds.md), decision 1). `respond` serves it with headers
   of its own, not the frames' `sandbox allow-scripts`, which would make it opaque: `Content-Security-Policy` with
   `default-src 'none'`, its script and its style sheet from the frames' origin, and `frame-src` the schemes the host may
   frame (`https:`, and `http:` for a permissive pack given an `http:` origin). **No `sandbox` in the header** (changed by
   the spike, CMD-734): WebKit refuses `allow-presentation` there with an error, and a header can't ask what the browser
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
  P-->>H: load (the one H started)
  H->>P: postMessage { url, allow }
  P->>P: source is window.parent, first message only
  P->>V: iframe src=url, the player's sandbox, allow, referrerpolicy
```

- **The page**: `frames/<hash>/player.html`, with one script: on the first message from `window.parent`, check that `url`
  is `https:` or `http:` and `allow` a list of the features a player uses, make the frame, and stop listening. A few
  dozen lines, no imports.
- **The host's page** (`player-frame.ts`): `playerFrame` makes the frame of `player.html` instead of the provider's, and
  sends the page once the frame loads; the rest (the box, the facade, the use changing, expand and zoom) is unchanged,
  since they act on the outer frame.
- **`respond` and the adapters** ([hosting](hosting.md), decision 8): `player.html` with its own headers, not the frames'
  `sandbox allow-scripts`, which would make it opaque; `_headers` for static hosts; the Tauri plugin.
- **`runCheck`** (decision 11): a check that `player.html` is served with its headers, and that a page it frames has an
  origin of its own (a page of the check's, on the frames' origin, standing in for a provider: the check reaches no
  outside site).

## Threats

| | Threat | What stops it |
|---|---|---|
| P1 | A component's frame navigates itself to `player.html`, with data in its URL | The URL goes to the frames' origin, the host's own server, as any self-navigation does today. The page loaded keeps the component's frame's flags, `allow-scripts` alone, so it is opaque; and the host's page never sends it an address: it sends only to a player page it made, after a load it started, and a component frame that loaded anything else is given its own document again (T11). |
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
  [hosting](hosting.md) decision 3 covers.

**Recommendation: build B, with decision 3 as changed.** The player page keeps the host's `frame-src` and `runCheck` as
they are, every threat it was checked against held, and every provider shows as it does today, in both browsers. For the
implementation: the checks must expect Chrome's warning on a host with one origin (P4), WebKit's style sheet line is
found or explained by its browser tests before it ships, and the hosting guide says what a provider sees as the referrer.

## Implementation plan

Five tasks, in this order, once the recommendation is accepted, and a sixth for the release. Each is reviewed on its
own; the first three change what CompMD ships. Every file of the bundle is served today with the contract's headers
(`CONTRACT_HEADERS`: `sandbox allow-scripts` among them), and every server copies them, so the player page's own
headers (decision 3) reach every server: that is why there are more than one.

| # | Task | What changes | Tests |
|---|---|---|---|
| 1 | **The contract: the player page's headers** | `player.html` in the frames' bundle, served with its own `Content-Security-Policy` (decision 3) in place of the contract's, and the rest of the contract's headers; `CONTRACT_HEADERS` says which file gets which; `runCheck` checks `player.html`'s headers as it checks the other files' (decision 1 said `runCheck` stays: its policy check does, its headers check doesn't) | `runCheck`'s unit tests; a host serving the player page with the frames' `sandbox` fails the check |
| 2 | **Every server sends them** | `@compmd/vite` (dev, preview, `_headers`), `compmd-host`'s `respond` (Rust) and its JavaScript binding, the blog's server, the Tauri plugin | each server's own tests, as they test the contract's headers now; `cargo make ci`, `cargo make tauri-check` |
| 3 | **The sandbox: the player page and the host's side** | the player page's script and style sheet (decision 2: its parent's one message, only once, `event.source` checked), built into the bundle; the host's runtime frames `player.html` and posts `{ url, allow }` after its load, in place of framing the provider's page (`player-frame.ts`); its flags and `allow` as decision 3 says | the sandbox's browser tests in Chrome and WebKit: `provider-pages` as now, two frames down; the spike's checks ported (P1, P2, a frame's navigation elsewhere refused); no request leaves the machine (CMD-726's guard); the console expected clean but for Chrome's P4 warning on one origin |
| 4 | **WebKit's style sheet line** | found and fixed, or explained, from task 3's browser test in WebKit, before the release | the test fails on any console error but those two expected |
| 5 | **The designs and the guides** | [embeds](embeds.md) decisions 1 and 3; [hosting](hosting.md): every file on the frames' origin is sandboxed by its header or takes its input only from its parent, and a second origin hides the host's address from what a component loads; the Developer's Guide's chapter 11 (*Serving `compmd/`*: `player.html` and its own policy, Chrome's warning on one origin; *Host mode*: what a provider sees as the referrer) and chapter 18 (*The server* and *The hosting check*: `player.html`'s headers; *Frames a host builds itself*: a page on the frames' origin takes its input only from its parent) | the guides' tested examples, `cargo make site` |
| 6 | **The release** | the next CompMD release's task, which tasks 1 to 3 add themselves to | |

No pack changes: an embed pack asks for a provider's page as it does now (`context.frame`), and the player page is the
host's. The spec doesn't either (decision 6).

## Not in this design

- Trusted components, which make their own frames ([embeds](embeds.md), decision 2).
- Frame mode, where an embed shows its fallback ([embeds](embeds.md), decision 8).
- A provider's height (decision 14 keeps a fixed one).
