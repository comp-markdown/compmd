# The sandbox's frame protocol

**Status: accepted (2026-10-30; revised the same day from a star, where every frame believed the host's page, to a tree; decisions 5 to 7 added 2026-11-24, from [the codebase audit](codebase-audit.md)).** The messages between the windows of [the sandbox](running-components-in-the-sandbox.md): who sends what to whom, and what each end checks. It builds on `@compmd/render`'s frame protocol ([render README, "In a frame"](../npm-packages/render/README.md#in-a-frame)) and replaces the playground's own messages (`editor/src/protocol.ts`).

## Proposed decisions

1. **The protocol is a tree.** Each frame has one port, to its parent, the window that made it, and talks to nothing else. Everything it gets (its level, policy, code, part, `host`, pings) comes from its parent; everything it sends (`set`, links, errors, its size) goes to it. A parent passes on what concerns the windows above it.
2. **A frame believes its parent only,** by its window (`event.source === window.parent`), never by its origin: the host's page may have an opaque origin itself. Parents are never less trusted than their children ([sandbox, decision 1](running-components-in-the-sandbox.md#proposed-decisions)), and the frame documents' policies make sure of it, so a message from a parent is one the frame may act on.
3. **The protocol is a layer of its own, with no DOM.** The message types, with their version, and each end's rules as plain state machines over `@compmd/render`'s `Port`: a frame takes `code` only after `level`; a parent gives `host` only to children it was told to; `set` is checked against the use's node. It is tested in Node, apart from the browser, and its messages are published as a JSON Schema (`npm-packages/sandbox/protocol.schema.json`), so a frame runtime or host runtime written elsewhere, a host's own or a sandbox outside a browser, can check itself against it.
4. **Two runtimes implement it,** the frame runtime (one end in each frame) and the host runtime (the other end, in the host's page and in every frame that has children). The browser's part, making frames, adding the policy, the ping timer, is theirs, not the protocol's.
5. **A frame's port is for one load** (2026-11-24, [sandbox, decision 10](running-components-in-the-sandbox.md#proposed-decisions)). A parent posts `hello` only after a load it started. A `load` it didn't start, the frame navigating itself or its element moved, gets nothing. For a U, the parent gives the frame its `src` again and says `hello` after that load, and three such loads within 10 s fail the frame. P and C are greeted once, and a second load fails them at once. A frame whose `ready` names another version is removed too, and reported with the reason `version`.
6. **Compile requests carry ids** (2026-11-24, revised with CMD-273). `compile` carries an `id`, H's own count, which `compiled` and `failed` repeat. An answer settles only the request with its `id`, and one with no request waiting is dropped, so two components of one name, a document's and an example's (spec §7.8), each get their own code, cached under their own source. A compile not answered within 30 s of H's awake time fails, and its component's uses show their fallbacks; C isn't pinged, and this stands for it. `image` stays matched by its URL: the same URL wants the same file, and only H answers it. `highlight` already carries an `id`, with its `timeout`.
7. **What a frame sends is checked before it is passed on** (2026-11-24): `set` only for an own key of the inputs that a use the parent sent the frame binds, the page frame included; `link` only when `safeUrl` takes it, against the host's schemes, and never as a reader's click on its own; `code` for a permissive frame only its own pack's permissive code and strict code.
8. **`@compmd/render`'s protocol stays as it is,** for a page's tree: `render`, `splices`, `theme`, `ready`, `set`, `error`, `rendered`, from its version 3, where the page came from: `reveal`, `rects`, `point`, `pointed`; and from its version 4, where each line is and when the page has drawn: `lines`, `layout` and `drawn`. The sandbox's messages travel on the same port, with their own version, as the playground's do today.

## The windows

| Window | Made by | Runs | May make |
|---|---|---|---|
| **H**, the host's page | the application; may itself be a sandboxed frame | the host runtime; the renderer and trusted components in host mode | P, U at any level, C |
| **P**, the page frame (frame mode) | H, one per document | the frame runtime, the renderer, the document's strict components | nothing |
| **U**, a use frame, `strict.html` or `permissive.html` | H; a permissive U, for a strict use in its slots | the frame runtime, the renderer for one use and its slots, components of its level | a permissive U: strict U |
| **C**, the compile frame | H, one per document | the compilers, no components | nothing |

In our [example](running-components-in-the-sandbox.md#the-examples), in frame mode: H makes P and C. In host mode: H renders the page, makes C, and makes U frames for `bar-chart` (with `sparkline` inside it), `mermaid`, `map` and `rating-summary`; a strict `legend` in `map`'s slot would be a U that `map`'s frame makes.

## The port

When a frame loads, for a load its parent started (decision 5), its parent posts `hello` to its window with one end of a new `MessageChannel`. The frame takes the first window message whose `source` is its parent, and listens on that port only; it ignores every other window message. The parent knows the frame by the window it made (`iframe.contentWindow`).

## The asks

`open`, `expand` and `frame`, the asks a parent acts on only on a reader's click in the frame or that may show over it, don't travel on the port (CMD-669, 2026-12-11, version 8). The frame posts each to its parent's window, `{type: "compmd-sandbox-ask", key, message}`, with the key its `hello` gave, a new one for each load the parent greets. The parent takes only a window message whose `source` is the frame's window and whose key is the frame's, and drops the asks the port brings.

- **Why:** the parent checks the reader's click as the ask arrives: its own window has the reader's activation, and the frame has its focus. A click in a frame reaches the parent's window, the activation and the focus, before a window message the click made, in Chrome and WebKit. A port's message doesn't wait for them: in Chrome, where a frame is a process of its own, it came first for most clicks on a loaded machine (145 of 192), and the parent dropped the ask. Measured with 16 pages at once, the focus coming from the host's text and from another frame; WebKit kept the order either way. No event says the focus came: the host's window gets a `blur` when the focus goes from its own text into a frame, and nothing when it goes from one frame to another.
- **The key:** the frame's window is the same after it navigates, so the `source` alone would take the asks of a document the frame navigated to. That document has no key: only `hello` gives it, after a load the parent started (decision 5).
- **What it gives code in the frame:** nothing it didn't have. Its code could post the asks on the port before, and could post them to the parent's window as well; the parent decides each as before.
- **The frame names no origin:** its origin is opaque, so it posts with `"*"`. The message goes to the document its parent holds, the one that made it and gave it the key; the ask's contents (a file param it was sent, an address) are the frame's.
- **`acted` and `save`** (CMD-808) are asks too: `acted` for the same reason as `open`, the parent checking the reader's click as it arrives, and `save` so that it comes after the `acted` before it, in the order the frame sent them.

## Messages

**A parent to its frame:**

| Message | Says | To |
|---|---|---|
| `hello {version, key?}` (a window message, with the port) | this is your port, and the key of your asks ([the asks](#the-asks)); C gets no key, as it never asks | every frame |
| `level {level, policy?, schemes?, packs?, timeout?}` | your level; for `permissive.html`, the second policy, with the pack's origins, which the frame adds before anything else; the host's own URL schemes; where the host serves the packs' files, ending in `/`, which a link or an image from a pack's definition is under by its place (spec §12.3); and how long to wait for `highlighted`, in ms (5,000 without it) | every frame, first |
| `code {components}` | each component's code: compiled text with its binding (`react`, `svelte`, `plain`) and CSS, a built module's file as a `Blob` with the plain binding and its `place` (`pack@version/path`), or a module's `{url, integrity}`, with a `binding` (`react`, `svelte`) for a pack's source component compiled ahead, whose module exports a Svelte component's CSS as `css`; text and `Blob`s with the library packs they import, in `libraries`, by name, each with its place, its file as a `Blob` and its own `libraries` ([sharing library packs](sharing-library-packs.md)). Each component has its `level`, its `pack`, its `example` number when it is an example's, and `print: "fallback"` when its uses print their fallback. A permissive frame gets its own pack's permissive code and the strict code, which it passes on to its strict children; another pack's permissive component comes without code, and its uses are `not-here` | P, U |
| `render`, `splices` | `@compmd/render`'s | P |
| `scheme {scheme, style?}` | the colour scheme of the page around the frame, `light` or `dark`, which the frame sets on its document and passes to its own frames; again when it changes. For U, `style` is the use's box's type, as `type-style` gives it, when it changed with the scheme (its colour): the frame's root takes it first, so the component sees the scheme and its colours change at once and draws once (version 9) | P, U |
| `part {node, inputs, example?, files?}` | the use to render, with its slots as expanded nodes, and the document's inputs; a code block a code renderer renders is its own node, with its `alt` and code, which are its fallback (spec §7.7). `files` has the answers for the file params of the use and its slots' uses, by the key of what each asks (its destination, `read`, `pack`, URL and `accept`): a `File`, a file's details, a page's address, `{refused}` or `{unavailable}`. U never asks for a file ([files in the sandbox](files-in-the-sandbox.md), decision 6) | U |
| `theme {tokens}` | `@compmd/render`'s | P, U |
| `type-style {style, fonts?}` | the use's box's type in the page (spec §7.4), which the frame's root takes, with the files of the document's own fonts its family names (spec §9.4) | U |
| `lang {lang}` | the use's box's language in the page (spec §7.4), a BCP 47 tag, which the frame's root takes, so the component's `lang` is it | U |
| `reveal {offset}`, `rects {id, offset}`, `point {on}` | `@compmd/render`'s: scroll to and mark what the text at `offset` drew, give its boxes, report the source of clicks or stop | P |
| `lines {id, from, count}` | `@compmd/render`'s: give up to `count` lines' places in the page, from line `from` | P |
| `styles {urls}` | the host's stylesheets | P, U |
| `host {port}` | a port for `host`, as calls and events | U frames of permissive packs given `host`, from H only |
| `ping {n}` | answer, or be stopped | P, U; C isn't pinged, since each `compile` times out instead (decision 6) |
| `compile {id, name, language, runtime, code}` | compile this; `id` is H's own count (decision 6) | C |
| `observe {on}` | record what passes in you and report it, asking your own frames too; or stop ([observing](#observing)) | P, U |
| `fetched {url, image?, refused?}` | the answer to `image` for the same `url`: the image's file as a `Blob`, or none when H can't or won't give it, or `refused` with its origin when the reader hasn't allowed that origin (spec §15) | P, from H |
| `images-allowed {origin}` | the reader allowed `origin`: the frame's images and uses refused for it ask again; a U gets it after a `part` with its files answered anew | P, U, from H |
| `files-changed {files, images}` | files the frame shows changed, as H learned ([a component's files](component-files.md), decision 14): its uses with a file param among `files` (by its file key) and its images whose `src` is among `images` ask for them again; a U gets it after a `part` with its files answered anew | P, U, from H |
| `file-given {id, answer}` | the answer to `file` with the same `id`: a `File`, a file's details, a page's address, `{refused}` with its origin, or `{unavailable}` with why (W133) | P, from H |
| `highlighted {id, lines?}` | the answer to `highlight` with the same `id`: each line's tokens, or none for a language the host's highlighter doesn't cover, a block the parent didn't send, or a failure ([the host's code highlighter](host-highlighter.md)) | P, U |
| `box {width}` | the width of the use's box's inside, when the frame loads and when the box changes size: the frame measures its component's natural size again and reports it (`size`) | U |
| `expanded {on}` | the use's box shows over the window, or back in place (spec §7.4, *Expanding the box*): the component's `expanded` follows, and its `update` is called; an answer to `expand`, or the reader closing it (Escape, the back gesture) | U |
| `mode {reason?, reasons?}` | why the frame's uses with a state file are in `view` ([state a component keeps](component-state.md), decisions 7 and 14): `reason` for all of them (`no-writer`, `read-only`, `print`), or `reasons` by component name (`denied`, `not-own`); none when they may edit. Until it comes, they are in `view` (`no-writer`). Before the first `part` or tree, and again when it changes: each use works its mode out again (an `unwritable` file is the frame's own reason), and its component gets an update when it changed. Unknown reasons are dropped | P, U |
| `saved {id, refused?}` | the answer to `save` with the same `id`: written, or `refused` with why, which the component's `save` rejects with | P, U |

**A frame to its parent:**

| Message | Says | From |
|---|---|---|
| `ready {sandbox}` | the frame listens, with the sandbox protocol's version; a page frame's renderer then sends `@compmd/render`'s own `ready` too | every frame |
| `loaded` | the code last sent is loaded, or shows fallbacks | P, U |
| `set {input, value}` | a component set an input, in `@compmd/render`'s shape; the parent checks that the input is an own key of the document's inputs and that one of the uses it sent the frame binds a param to it, P's page included (decision 7), and passes it up | P, U |
| `error {reason, component, use?, message}` | `@compmd/render`'s (`file` for a file param's file that can't be had, W133), plus `failed` (code that didn't compile or load) and `not-here` (a use whose level this frame can't hold, or another permissive pack's, Q2 of the design); `use` is the use's id in the frame, which the parent puts the frame's own key in front of as it passes it up. A parent reports a frame whose `ready` names another version itself, naming that version, as it reports one that navigated itself | P, U |
| `recovered {component, use}` | a use that failed draws again, by the `use` its `error` named: H takes the failure off what it listed | P, U |
| `uncaught {message}` | the use's component threw after its `mount` or `update` returned, nothing catching it: an `error` or `unhandledrejection` event of the frame's window, each message once until the next `part` (spec §7.4, *A component that throws later*). The parent names the component from its own records, never the frame's code, cuts the message to 2,000 characters, records it as `threw` in its observer and reports W118, the drawing kept. A browser's notice with no error (Chrome's ResizeObserver loop) is none; WebKit gives a `blob:` module's error as "Script error.", which is sent as "an error the browser shows only in its console". P holds many components and can't tell whose an error is: it sends none | U |
| `link {url}` | the frame says a link was clicked. Its URL and its timing come from the frame's code, so the parent passes it on only when `safeUrl` takes it, against the host's schemes, and H shows the reader the URL before anything opens (spec §15 rule 4) | P, U |
| `rendered {ms}` | `@compmd/render`'s, from P; from U, its use's `mount` has run with its code loaded, its `size` sent just before: the parent shows the use's fallback in its box until then, and the drawing in its place after (spec §7.4, *A component not drawn yet*) | P, U |
| `rects {id, rects}`, `pointed {source}` | `@compmd/render`'s: the boxes asked for, in P's viewport; the source of what the reader clicked, only after `point {on: true}` | P |
| `lines {id, lines, done}`, `layout {}`, `drawn {seen}` | `@compmd/render`'s: a batch of lines' places, in P's page, and whether it was the last; what P shows moved, at most once an animation frame; P's uses have drawn | P |
| `size {width, height}` | a use frame's component's natural size, which the parent gives the use's box ([sizing a component in its box](sizing-components.md)): its height at the width `box` gave, and its width laid out with none | U |
| `settled {seen}` | the frame has settled after the first `seen` messages that change what it shows (`code`, `render`, `splices`, `part`, `scheme`, `theme`, `styles`): its uses drawn, their `busy` promises settled, its own frames settled and sized, its images, stylesheets and fonts loaded, then a frame with nothing moving ([settled](#settled)) | P, U |
| `pong {n}` | the answer to `ping`: a whole number above the last answered and at most the last sent | P, U |
| `compiled {id, name, code, css?}`, `failed {id, name, message}` | the result of the `compile` with the same `id`; only it is cached | C |
| `observed {events}` | what the frame recorded since its last report, its own frames' reports in it; only after `observe {on}` | P, U |
| `image {url}` | the page needs an image by its `src`, which it can't fetch: H fetches it, only if it is an image of the trees and splices H sent P, and answers with `fetched` | P |
| `allow-origin {origin}` | the reader asks, by the button beside a refused image or file, to see what comes from `origin`: H asks them with its own question, only about an origin of images or file params it sent P, or that the last `part`'s files were refused for (U), and not again within a minute of a refusal (spec §15) | P, U |
| `file {id, param}` | the page needs a file param's file (spec §7.4), `id` the frame's own count: H gets it only for a file param of the trees and splices it sent P, as the tree marks it, and answers with `file-given` | P |
| `open {param}` | a component offers the reader its file param's file (`open`, spec §7.4), at any time: H acts only for a file param of what it sent the frame, and only on a reader's click in that frame: its own window has the click, and the frame has its focus ([files in the sandbox](files-in-the-sandbox.md), decision 9; [embeds](embeds.md), decision 2) | P, U |
| `expand {on}` | the component asks for its box over the window, or back (`expand`, spec §7.4): the parent acts only on a reader's click in that frame, as for `open`, and says what came of it with `expanded` | U |
| `frame {url, allow?}` | the component asks for the page at `url` in its box, with the features `allow` names (`frame`, spec §7.4). For a permissive U, at a URL of an origin its pack is given, H frames the page at once in the box over the hidden U, with the features of the player's list (`autoplay` never); for a strict U, at an `https:` URL, it shows its own question there with the full URL, and frames the page on the reader's click on its Open button; for any other, on a reader's click in that frame as for `open`, it shows its line and the use's fallback there. A permissive U drops its strict children's ([embeds](embeds.md), decisions 1, 2 and 6) | U |
| `highlight {id, code, language}` | a code block's tokens, by its text and fence language, `id` the frame's own count: the frame loads no highlighter. The parent answers with `highlighted` only for a block of the trees, splices or part it sent the frame; a permissive U asks H for its strict children's, as its own. H highlights one block a task, for all its frames together. Without an answer within `timeout`, the block keeps its text | P, U |

| `acted` | the reader clicked, touched or pressed a key in the frame: a trusted `pointerdown`, `touchstart` or `keydown` (not a held key's repeat), which the frame's document catches before its components. The parent takes it only on a reader's click in that frame, as for `open`, and a permissive U then passes it up as its own; it holds until the frame loads again | P, U |
| `save {id, component, param, contents}` | a component saves its use's state file (`save`, spec §7.4, [state a component keeps](component-state.md)), `contents` a `Blob`, `id` the frame's own count. The parent refuses it unless `param` is a writable file param of a use of `component` it sent the frame and the frame's `acted` holds; a permissive U then passes it up as its own. H writes it through its host's writer, refusing it in `view` or past the cap (25 MB unless the host sets another), and answers with `saved` | P, U |

`open`, `expand`, `frame`, `acted` and `save` come as window messages with the frame's key, never on the port ([the asks](#the-asks)).

**A save is checked twice.** In the frame, the renderer refuses a save made during the component's `mount` or `update`, or before a reader's click, touch or key press in its own box (decision 5 of the design). The parent can't see the frame's boxes: it checks the reader's action per frame. So in a host-mode page, where each strict use has a frame of its own, the parent's check is the use's; in a page frame, which holds all of the page's strict uses in one realm, strict code there could save a state file of any use of the frame, of the component it names, after a reader's click anywhere in that frame. It still writes only a writable file param H sent that frame, in `edit`, within the cap.

A parent passes its children's `set`, `link` and `error` up, each with what it knows of where they came from, so H gets them all.

## Observing

For developer tools ([the Developer Tools](devtools.md), decisions 5 and 6, and its threat model). Only H starts it, when its host observes a view; each window then records its own part, and a frame reports it to its parent:

- **What a window records:** the frames it makes (`frame`, with the level, the network and what it renders; `gone`, with why), a copy of each message on their ports (`message`, `down` or `up`), the components it mounts (`mounted`, `updated`, `unmounted`, each with its time) and their fallbacks (`fallback`), each mode a use with a state file takes (`mode`, with why it is in `view`; the developer sees the reason, the component only its mode), each `set` it refused (`refused`, of an input none of the frame's uses binds), and `dropped` when it held too many. Each has its time, `at`, in milliseconds since the epoch. Pings, pongs, `observe` and `observed` aren't copied: one a second from every frame would push the rest out. Values longer than a limit are kept by their size (`{ $text: length, start }`, `{ $blob: size, mime }`, `{ $more: count }`).
- **Ids are paths:** in what a window records, `""` is the window itself and `"2"` its second frame. A parent puts its child's id in front of each id the child reports (`""` becomes `"2"`, `"1"` becomes `"2/1"`), so a frame can only report on itself and the frames under it.
- **A frame starts** when it gets `observe {on: true}`: it reports its live frames and components first, asks its frames, and sends `observed` every 100 ms with at most 2,000 events, counting what it drops. `observe {on: false}` stops it and its frames, and drops what waits.
- **A parent takes `observed` only while it asked,** at most 2,000 events of one, checks each event against the schema's `observedEvent`, rebuilt from its own fields, drops what isn't one, and nests the rest under the frame's id. It acts on none of it: levels, `set`, `host` and which frames to stop come from the checks above, never from a report. H keeps the last 2,000 events of each source, itself and each of its frames, and marks what a frame reported as that frame's.

## Settled

For a host that waits until its page stops moving ([sandbox README, *When the page has settled*](../npm-packages/sandbox/README.md)). Each window settles bottom-up, and a parent counts what it asked for:

- **A parent counts** each message it sends a frame that changes what the frame shows: `code`, `render`, `splices`, `part`, `scheme`, `theme`, `styles`, `type-style`, `lang`, and `box`, a new width the frame answers with its size. The frame counts what it takes, in the same order, since the port keeps it.
- **A frame sends `settled {seen}`** each time it settles, with its count: its code loaded, its uses drawn (`@compmd/render`'s `drawn`), its own frames settled for everything it sent them and their sizes applied, its images and stylesheets loaded or failed, its fonts loaded, then a layout done at once, every box's view in it measured (`@compmd/render`'s `measureZoomViews`), with nothing changing: never an animation frame, which a frame off screen never gets in Chrome, so nothing its drawings would do in one is left to move them once it is drawn. It sends its last `size` before it.
- **The host's page settles** the same way, then waits for its next rendering step, where its observer of each use's box gives the frame its new size: a frame that took one makes the page settle again (`moved`), after the frame's answer to its new `box`.
- **A parent takes it** only when `seen` is what it sent, counting `@compmd/render`'s messages it posts on the port too: a `settled` for an older render is dropped, and the frame isn't settled until the next. A frame it stopped (W118) counts as settled, and so does one that hasn't said it after 10 s.
- **H** is settled when its own page is, by the same rules, and every frame it made is. A frame's code can send `settled` early or never: the page then settles early, or 10 s later, and `layout` still says when it moves. Nothing H shows depends on it.

## Sequences

**Opening a document, frame mode.** H makes C and P, each a `strict.html`. Each sends `ready`; H sends `level {strict}`, then C each component's source, and P `code` and `render`. P renders the page and mounts `bar-chart`, `sparkline` and `mermaid`; `stars`, `rating-summary` and `map` show their fallbacks, and P sends `error {not-here}` for each.

**Opening a document, host mode.** H renders the page; `stars` mounts in it. For `bar-chart` it makes a `strict.html` frame in the chart's box and sends `hello`, `level {strict}`, `code` (the bar chart's and the sparkline's) and `part` (the chart's node, the sparkline in its slot). For `map` it makes a `permissive.html` frame and sends `level {permissive, policy}` with `tiles.example.com`, then `code` and `part`; for `rating-summary` the same, plus `host`.

**A strict use inside a permissive one.** `map`'s frame renders its slot, finds `legend`, makes a `strict.html` frame there, and sends it `hello`, `level {strict}`, `code` (from what H sent it) and `part`. It pings it, and passes its `set`, `link` and `error` up to H.

**An edit.** H sends P `splices` (frame mode) or renders them (host mode), and sends `part` to every frame whose use changed; a frame does the same for its children. Uses keep their frames through edits, as the renderer's keys keep its views, so an edit updates a frame instead of making it again. A use that is gone loses its frame; a new one gets one. When the document's components change, H compiles them in C and sends `code` to the frames that have them, which pass on their children's.

**A frame that hangs.** Each parent pings its frames every second; a frame that hasn't answered within `timeout` is removed, and its use shows its fallback (W118). So is one that hasn't said `ready` within `timeout` (5 s at least) of its document loading: its runtime never loaded. Both times are the parent's awake time, counted a tick at a time: a page and its frames may share a thread (WebKit; Chromium's frames in the page's process), and while it is busy, with another frame's large module say, a frame can neither load nor answer, so a busy stretch of any length counts as one tick against it.

**Strict code tries to break out.**

| It tries | What happens |
|---|---|
| to make a frame of `permissive.html` or `strict.html` | refused: `strict.html` has `frame-src 'none'` |
| a `srcdoc` frame | it inherits the strict policy: no network, whatever it is sent |
| to send a frame a second policy, code or params | the frame takes them only on its port, from its parent |
| to post `set` for an input its use isn't bound to | its parent checks `set` against the use's node, and drops it |
| to get `host` | only H gives `host`, and only to a `permissive.html` frame of a pack given `host` |
| to have H fetch a URL for it, through `image` | H fetches only the images of the trees and splices it sent P, so a URL code made up, with data in it, is never fetched |
| to send H a `pointed` or `rects` of its own | H takes from them only a source and boxes that are numbers; a made-up click can move an editor's caret, nothing more |
| to navigate its own frame, with data in the URL | the host's page's `frame-src` keeps it to the frames' origin; its parent says nothing to what loads; a U is given its own document again, and failed after three within 10 s, and a P or C is failed (decision 5) |
| to send a `link` with a `javascript:` URL, or one no reader clicked | the parent passes on only what `safeUrl` takes, and H shows the reader the URL before anything opens |
| for C, to answer a compile it wasn't asked, or answer one with another's result | an answer settles only the compile with its `id` (decision 6) |
| to send H `lines` of its own, or `layout` again and again | H takes only whole line numbers and rects that are numbers, and asks for lines at most once an animation frame however often `layout` comes; made-up places move a gutter's numbers, nothing more |

## The sequences, drawn

**Opening a document in frame mode.** The page and its strict components share one frame; the compile frame runs no components.

```mermaid
sequenceDiagram
    participant H as H, the host's page
    participant C as C, the compile frame
    participant P as P, the page frame
    H->>C: hello (window message, with the port)
    C-->>H: ready {sandbox}
    H->>C: level {strict}
    H->>C: compile {chart, jsx, …}
    C-->>H: compiled {chart, code}
    H->>P: hello (window message, with the port)
    P-->>H: ready {sandbox}
    H->>P: level {strict}
    H->>P: code {chart: strict, map: permissive, stars: trusted}
    P-->>H: loaded
    H->>P: render {tree}
    Note over P: mounts chart; map and stars show their fallbacks
    P-->>H: error {map, not-here}, error {stars, not-here}
    P-->>H: rendered {ms}
    P-->>H: set {region, eu}
    Note over H: checks that a use binds region, then processes again
```

**Host mode, with a strict component in a permissive one's slot.** Each frame believes its parent only; the permissive frame makes the strict one and passes on what H gave it.

```mermaid
sequenceDiagram
    participant H as H, the host's page
    participant M as map's frame (permissive)
    participant L as legend's frame (strict)
    Note over H: renders the page; stars mounts inline
    H->>M: hello (with the port)
    M-->>H: ready {sandbox}
    H->>M: level {permissive, connect-src tiles.example.com …}
    Note over M: adds its second policy before any code
    H->>M: host (a port, if the pack is given host)
    H->>M: code {map: permissive, legend: strict}
    H->>M: part {map's node, legend in its slot}
    M->>L: hello (with the port)
    L-->>M: ready {sandbox}
    M->>L: level {strict}
    M->>L: code {legend}, part {legend's node}
    L-->>M: set {layer, roads}
    Note over M: checks that its part binds layer
    M-->>H: set {layer, roads}
```

**Strict code poses as a parent.** A frame takes its hello from the window that made it, and nothing else.

```mermaid
sequenceDiagram
    participant H as H, the host's page
    participant S as a strict frame
    participant B as a frame H made, not yet given its port
    S->>B: hello, through top.frames (window message, with a port of its own)
    Note over B: event.source isn't its parent: ignored
    S->>B: level {permissive, connect-src *}, code {…}
    Note over B: not on a port it took: ignored
    H->>B: hello (with the port)
    Note over B: from its parent: this is its port
```

**A frame that hangs.**

```mermaid
sequenceDiagram
    participant H as the frame's parent
    participant U as a use's frame
    loop every second
        H->>U: ping {n}
        U-->>H: pong {n}
    end
    Note over U: a component loops forever
    H->>U: ping {n+1}
    H->>U: ping {n+2}
    Note over H: no answer within the timeout
    H->>H: removes the frame; the use shows its fallback (W118)
```

## Checks, by end

- **A frame:** it starts only with an opaque origin (`self.origin === "null"`), so a frame document embedded without `sandbox` runs nothing; its port comes in a window message from its parent; it adds the `level` policy before it loads any code; it runs code and renders parts only from its port; it answers `ping`.
- **A parent:** it says `hello` only after a load it started; it gives a U that loaded anything else its `src` again, failing it after three within 10 s, and fails a P or C that loads again (decision 5); it makes children only of a lower level than its own (a permissive frame, only strict ones); it sends each child only its own use's part and code, a permissive frame only its own pack's permissive code; it checks each `set` against the uses it sent, as an own key; H matches each compile's answer to its request by `id`, and fails a compile after 30 s; it passes on a `link` only when `safeUrl` takes it; it pings its children; it takes `observed` only after it asked, and checks each event; it takes a frame's asks only as window messages from the frame's window with the key of its last `hello` ([the asks](#the-asks)); it takes `acted` only on a reader's click in that frame, and passes up a `save` only for a writable file param of a use of the named component it sent the frame, after its `acted`.
- **H:** it gives `host` only to permissive frames of packs the configuration gives `host`; it never acts on `link` without showing the reader its URL first; it asks P for clicks (`point`) only once its host listens for `pointed`, and passes on only a well-formed source and boxes; it fetches for `image` only the images of the trees and splices it sent P, without credentials or a `Referer`, and answers only with a file that is an image; it highlights for `highlight` only a block of the trees, splices and parts it sent the frame (a permissive U checks its own children's the same way); it gets a file for `file`, and offers one for `open`, only for a file param of what it sent the frame, and offers it and expands a box for `expand` only on a reader's click in the asking frame, its own window activated and that frame focused; it frames a page for `frame` at once only for a permissive U, at an origin its pack is given, and for a strict U only on the reader's click on its own Open button, after showing the page's full URL, `https:` only; it never shows the reader the URL of a `frame` it refuses; it writes a `save` only in `edit`, within the cap, through its host's writer.

## Versions

The sandbox's version travels in `hello` and `ready`, beside `@compmd/render`'s. A host may serve the frame documents from an older deploy than its page: a frame with another version gets nothing, and its parent removes it and reports it with the reason `version`.

**After 1.0.0, a new version is a new major version of the packages** (decided 2026-12-12, [Release 1.0.0](release-1.0.md), decision 9), since a host's page and the frames it serves of another version don't work together: `@compmd/sandbox` and the packages released with it go to the next major version with it. The one exception is a version whose frames and parents also accept the version before it, so a page and frames one version apart still work; it may come in a minor version. Adding a message an end may ignore, as versions 7's later changes did, needs no new version at all.

- **Version 2** added `highlight` and `highlighted` and the level's `timeout`: the frames ask the host's page for their code blocks' tokens and load no highlighter ([the host's code highlighter](host-highlighter.md)). A host's page and the frames it serves upgrade together.
- **Version 9, later** (2026-12-19, CMD-808) adds a use's state files ([state a component keeps](component-state.md)) without a new version: `mode` and `saved` to a frame, `acted` and `save` from it as asks, a file param's `write`, and the observer's `mode` record. An older frame ignores `mode` and `saved` and never asks to save. An older parent drops `acted`, `save` and `write`, and sends no `mode`: a frame keeps its uses in `view` (`no-writer`) until `mode` comes, so it never asks such a parent to save.
- **Version 9** (2026-12-12, CMD-682) gives `scheme` the box's type when it changed with the scheme. Before, the parent sent `scheme`, then `type-style` with the new colour; the frame took each in its own task, so its component drew once in the new scheme with the old colour, then again.
- **Version 8** (2026-12-11, CMD-669) sends `open`, `expand` and `frame` as window messages with a key `hello` gives ([the asks](#the-asks)): a frame of version 7 sends them on the port, where a parent of version 8 drops them.
- **Version 7, later still** (2026-12-10, CMD-332) adds `frame` without a new version: a frame that doesn't know it never sends it. The same task made H act on `open` and `expand` only on a reader's click in the asking frame, as spec §7.4 says, where it acted on a click anywhere on its page before.
- **Version 7, later** (2026-12-09, CMD-629) adds `expand` and `expanded` without a new version: a frame that doesn't know them never sends `expand`, and ignores `expanded`.
- **Version 7** (2026-12-07, CMD-634) adds a use's files ([files in the sandbox](files-in-the-sandbox.md)): `file` and `file-given` for P, `part`'s `files` for U, `open` from both, `allow-origin` and `images-allowed` for U too, `files-changed` (CMD-635), and the error reason `file` (W133).
- **Version 6** (2026-12-02, CMD-535) adds `uncaught {message}`: a use frame says its component threw after it drew, which was W118 nowhere before but the browser's console (spec §7.4).
- **Version 5** (2026-11-30, CMD-488) adds `lang {lang}`: the parent says the use's box's language when the frame loads and when it changes, as it says its type, so a component writes dates and numbers in the document's language (spec §7.4).
- **Version 4** (2026-11-24, decisions 6 and 7) gives `compile`, `compiled` and `failed` an `id`, and `code`'s components their `pack`.
- **Version 3** made a use frame's `size` its component's natural size, and added `box {width}`, with which the parent says the width of the box's inside when the frame loads and when the box changes size ([sizing a component in its box](sizing-components.md)). The parent says it because a browser pauses a frame's own observers while it is off screen, and may not give it its new size then; a message always arrives.

## From the playground's messages

| Playground (`editor/src/protocol.ts`) | Sandbox |
|---|---|
| `FRAME_HELLO` with the port | `hello {version}` |
| `components {components}`, compiled in the frame | `code {components}`, compiled in C |
| `components-loaded` | `loaded` |
| `component-failed` | `error {reason: "failed"}` |
| `host-style {style}` | `styles {urls}`; the playground's stylesheet picker becomes a list of URLs |
| `source-link {fragment}`, `open-link {url}` | `link {url}`; the playground handles `#:~:text=` links itself |

## Open

- **`@compmd/render`'s protocol** could take the sandbox's messages into its own, or stay as it is with the sandbox's beside it on the same port (recommended, decision 8): a host that builds its own sandbox can still use `connectFrame` and `serveFrame` alone.
