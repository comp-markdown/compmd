<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/comp-markdown/compmd/main/branding/compmd-dark.svg">
  <img src="https://raw.githubusercontent.com/comp-markdown/compmd/main/branding/compmd-light.svg" alt="CompMD" width="200">
</picture>

# @compmd/sandbox

Runs a [CompMD](https://compmd.dev/) document's components in a browser at the trust levels of [spec §15](https://compmd.dev/spec/#15-security): strict code in frames with no network, permissive code in frames that reach only their pack's origins, and the host's own trusted code in its page. A host gives it trees and its configuration; it never writes a frame or a content security policy itself. The design is [running components in the sandbox](https://github.com/comp-markdown/compmd/blob/main/docs/running-components-in-the-sandbox.md), its messages [docs/sandbox-protocol.md](https://github.com/comp-markdown/compmd/blob/main/docs/sandbox-protocol.md).

**Website:** [compmd.dev](https://compmd.dev/), with the spec and a playground to try CompMD in.

```sh
npm install @compmd/sandbox @compmd/render @compmd/processor
```

It implements version **1.2** of the [CompMD specification](https://compmd.dev/spec/), which is versioned on its own, and shares its version with `@compmd/render` and `@compmd/processor` ([how releases work](https://github.com/comp-markdown/compmd/blob/main/docs/releases.md)).

**Versions:**
- **1.1.0:** on `@compmd/render` 1.1.0 and the spec's version 1.1; nothing else changed.
- **1.2.0:** on `@compmd/render` 1.2.0. The type `Gone` is renamed `GoneReason`; the old name stays, deprecated, until 2.0.
- **1.2.1:** nothing changed; released with `compmd-lsp` 1.2.1, whose Windows binaries start without the Visual C++ runtime.
- **1.3.0:** on `@compmd/render` 1.3.0: state a component keeps ([the design](https://github.com/comp-markdown/compmd/blob/main/docs/component-state.md)). `ViewOptions.stateFiles` writes a use's state files and `readOnly` shows a read-only view; `View.readOnly(on)` and `View.remode()` change them. A frame's save goes to its parent, which checks it again: a writable file param it sent the frame, after a reader's click, touch or key press in that frame, in `edit` and within the cap. The observer records each use's mode, with why it is in `view`, which the Developer Tools show. The sandbox protocol stays at version 9: a frame and a parent of 1.2 work with these, and save nothing.
- **1.4.0:** on `@compmd/render` 1.4.0: in a frame as on a page, a box's toolbar and hand tool stay above a drawing's own layers (an editor's canvas), so *Expand* and the zoom buttons work over it. The sandbox protocol stays at version 9.
- **1.5.0:** on a custom scheme, a provider's page is framed through the player page at the http address the host's adapter gives (`globalThis.__COMPMD__.player`), and without one a YouTube embed shows its link in place of a player that would refuse to play. In host mode, a use's frame gets the code of the components its use holds, and no other, where it loaded every pack of the document; and in Chromium the host's page downloads a pack's built module once, checked by its hash, and gives it to the frames, which downloaded it once each. A page with a content security policy allows it with `packs/` in `connect-src`, as `cspFor` gives it; without that, each frame downloads it as before.
- **1.6.0:** `open` takes `wikiLink`, the address a wiki link's target stands for, in host mode; without it, a wiki link shows its label, as before.
- **1.0.0:** on `@compmd/render` 1.0.0 and the spec's version 1.0. A scheme switch reaches a frame in one message, `scheme` carrying the box's type when it changed with it, so a component draws once per switch, in the new colours. Breaking: the frames speak the sandbox protocol's version 9, so a host's page and the frame documents it serves are upgraded together. From 1.0.0, a 1.x release only adds to what *Stable surface* names ([what 1.0 promises](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)).
- **0.20.0:** on `@compmd/render` 0.20.0 and the spec's draft `1.0-draft.33`. A frame's `open`, `expand` and `frame` reach the host's page as window messages with the key its `hello` gave (`ASK`, `ASKS`), not on its port, so a reader's click in a frame is never dropped on a busy machine ([the protocol's *The asks*](https://github.com/comp-markdown/compmd/blob/main/docs/sandbox-protocol.md#the-asks)). A permissive pack's `network` takes `https://*.example.com`, every subdomain of a host, and `https:`, every HTTPS origin, beside origins (spec §15). A file's details have `size: null` when the host can't tell its length: no `Content-Length`, a compressed answer, or an answer from another origin. Breaking: the frames speak the sandbox protocol's version 8, so a host's page and the frame documents it serves are upgraded together.
- **0.19.0:** on `@compmd/render` 0.19.0 and the spec's draft `1.0-draft.31`. A provider's page in a use's box (spec §7.4, `frame`; [embeds](https://github.com/comp-markdown/compmd/blob/main/docs/embeds.md)): the host's page makes the page's frame itself, with the page's own origin and a fixed `sandbox`, never in the component's frame; a permissive use's page shows at once for an origin its pack's `network` gives, a strict use's on the reader's confirmation, which shows the page's full address, for `https:` only; it passes on only the features of a short list, never `autoplay`; any other call shows the use's fallback with a line of the host's. A use frame's components expand the host's box for the use (`expand`, `expanded`), only on a reader's click in the frame. `open(param, how)` offers a file to save or to view. A trusted use's context stays the renderer's, so its `scheme` and `expanded` are kept up to date. The frames' messages `frame`, `expand` and `expanded` are new; the protocol's version is still 7, since a frame that doesn't know them never sends them.
- **0.18.0:** `open()` takes, per view, `resolve(destination, kind)`, `@compmd/render`'s resolver, and `files(url, kind)`, the file of a relative image or font by the address it resolved to, for a host showing several documents in one page or a document whose folder isn't where the page is (a review's revision, an app with no server). Both page modes: the host's page renders with it, and a page frame's images, fonts and links, which it names as the document has them, are resolved in the host's page, so a link the reader follows in the frame comes as `link` resolved. The frames' protocol is unchanged. A framed drawing's sizer declares its natural size to the box's view (`@compmd/render`'s `NATURAL_WIDTH` and `NATURAL_HEIGHT`), so a drawing whose column narrowed keeps its own width in its box, where it kept the column's widest; with `@compmd/render` 0.18.0, it starts fitted to its box unless the box says `zoom=natural`. A use's files (spec §7.4, [files in the sandbox](https://github.com/comp-markdown/compmd/blob/main/docs/files-in-the-sandbox.md)): the host's page gets each one in both modes (`HostFiles`), from the host's schemes, a registry pack, the view's `files` or a fetch under the image gate, typed, checked against the param's `accept` and capped (`fileCap`, `FILE_CAP` 25 MB by default); a page frame asks for them, a use frame gets them with its part; a refused origin shows the use's fallback with *Show files from …*; a file that can't be had is W133; `open` offers a file only after a reader's click, through the host's `openFile` or as a download; `view.filesChanged(urls)`, for a host that learns a file changed (an editor's preview), has the images and uses that read it ask for it again. Breaking: the frames speak the sandbox protocol's version 7 (`file`, `file-given`, `open`, `part`'s `files`, `files-changed`), so a host's page and the frame documents it serves are upgraded together. A frame off screen settles: a frame no longer waits for an animation frame, which a browser doesn't give one it doesn't draw, but measures its boxes' views at once, so `view.settled()` comes once the page is laid out rather than after two 10 s caps; and settled waits until each frame's last size is applied, the host's page's next rendering step and the frame's answer to its new width (`box` is counted), so what a host measures after it is final.
- **0.17.0:** on the spec's draft `1.0-draft.28`. A framed drawing in a box with controls is zoomed and panned from outside its frame (a transform on the frame, which takes its size from the page's observer of its box), so the frame's document is told nothing and keeps its pixel ratio; on paper, a framed drawing wider than its box prints whole, scaled to the box's width by CSS alone. A frame told its box was sized by the author (`fit.sized`) fits its drawing to the box; one not sized keeps the drawing's natural size. The frames' policy allows WebAssembly compiled from bytes (`'wasm-unsafe-eval'`), for the packs that are WebAssembly (graphviz, jq), which reaches only what the frame's scripts reach. A function fence (`compmd function=…`) is highlighted, its name as a function's, its signature as YAML and its body as CEL (`@compmd/textmate` 0.5.0). Breaking: types are named for what their data is: `Observed` is `ObserverEntry`, `Compiled` `CompiledModule` (also from `@compmd/sandbox/build`).
- **0.16.0:** on the spec's draft `1.0-draft.27`. A framed component that throws after its `mount` or `update` returned (in an observer, a timer, a promise nothing handles) is W118 with what it threw, its drawing kept, once for each message until it updates: the view's `uncaught` event. A component in the host's page, or in a page frame with others, isn't told apart, and its errors reach only the browser's console. Markdown and CompMD blocks are highlighted by CompMD's own TextMate grammar, as the editors colour them, its frontmatter, params and expressions in their languages (`@compmd/textmate` 0.4.0, a dependency); `@compmd/sandbox/grammar` gives it to a host's own Shiki: `COMPMD`, the grammars it embeds (`EMBEDDED`), GitHub's themes with its interpolation coloured (`githubThemes`, `withInterpolation`), and a definition's inside as written (`asWritten`). Breaking: the protocol's version is 6 (`uncaught`), so a host's page and its frames are upgraded together; `highlightWith` takes one Shiki, which loads each language's grammar as a block needs it, in place of two (`Shikis` is gone), and `@compmd/sandbox/grammar`'s `splitYaml` is gone.
- **0.15.0:** on the spec's draft `1.0-draft.26`, under the Apache License 2.0 from this version (MIT before). The basics, `@compmd/basics` (`BASICS`, `basics`), the sandbox's own components, which the processor serves when the host lists the pack as ambient: `foldable`, a section the reader folds and unfolds; `steps`, an ordered list drawn as numbered steps; and `tabs` and `tab`, one tab shown at a time, a code group among them, `selected` binding the chosen label to an input. They run wherever a use of them is, in the host's page and in every frame. Which component calls through `host` (spec §7.4): a host gives `host` as a function of a `Caller` (the component, its pack and version, its level and the use's `element`), and each caller gets the API it returns (`HostSource`). A component's box's language reaches its frame, whose root takes it, and the component gets `context.lang`, with an update when it changes. In host mode, `view.scheme()` also has each use read its box's type again, for a host that switches its theme with a stylesheet, and a document opened again replaces the page, as in frame mode. A view destroyed meanwhile highlights nothing more, and Shiki doesn't tokenize a block once its grammar loads. In frame mode, a registry pack's component draws in a rendered example, and a module given as code is imported once per place in a pack in a frame, so an example's uses share it with the document's. Breaking: the protocol's version is 5 (`lang`), so a host's page and its frames are upgraded together.
- **0.14.0:** on the spec's draft `1.0-draft.24`. The highlighter tokenizes each line of a block whole, with no time limit: Shiki's default stopped a line after half a second and gave the rest of it the last token's colour, in each theme on its own, so on a slow or busy machine a line came out half highlighted, its light and dark colours disagreeing.
- **0.13.0:** the release's version, on the same spec draft, `1.0-draft.22`; nothing else changed.
- **0.12.0:** the spec's drafts `1.0-draft.21` and `1.0-draft.22`. `view.scrollToLine(line)` scrolls, as little as it takes, to the block that holds `line`, in both page modes, without marking it as `view.reveal` does, so a page that follows an editor as the writer types scrolls without a flash at every key. `buildLibraries` finds a library in the nearest `node_modules` above the root that has it, as Node does in a workspace, and says when none has it (`npm install …`); `packageFolderOf(name, root)`, in `@compmd/sandbox/build`, gives that folder. `runCheck` checks a host's `registry/` proxy, given a pack its registries have (`registry`), and its report lists what it skipped (`skipped`).
- **0.11.0:** an image's origin is that of the URL the page loads, its `src` read against the page's base, so `//tracker.example/p.png` is asked about; one on the page's own origin isn't, relative or not. `ImageGate` takes the `base` (the host's page's `document.baseURI` by default; outside a page it must be given). A frame's `allow-origin` keeps the reader's stored answer until they give a new one (`ImageGate.askAgain`). Breaking: `packImages` is `packFiles`, and gives a registry pack's fonts' files as well as its images, in the page and in its frames, so a font such a pack exports loads instead of showing its fallback; `@compmd/registry`'s `resolvePacks` gives it as `files`. A use whose component isn't drawn yet shows its fallback, never a gap (spec §7.4): in a frame, until its code has loaded; in host mode, in the host's page until its frame says its component has mounted (`rendered`), then the drawing in its place, so the text around an inline use moves once. A frame that navigates itself gets nothing more: a use frame is given its own document again, and fails after three such loads in 10 s; the page and compile frames fail at once; `runCheck` checks the page's `frame-src`. A permissive pack's frame runs only its own pack's code (`HostComponent.pack`). A document's component and an example's of one name each compile to their own code, and a compile that never answers fails after 30 s. Every message from a frame is checked against one table before the parent acts on it; a frame's `link` goes through `safeUrl` with the host's schemes; a page frame sets only inputs a use it was sent binds. The frame runtime starts only in a sandboxed frame (an opaque origin), and where a host can set headers it MUST serve the frame documents with `Content-Security-Policy: sandbox allow-scripts`. `trusted` mounts the components the host implements (spec §7.1); of a strict or permissive pack, their uses show their fallbacks with `not-here`. A frame that navigated itself fails as `navigated`. The spec's drafts `1.0-draft.19` and `1.0-draft.20`. Breaking: the frames speak the sandbox protocol's version 4 (`compile`, `compiled` and `failed` carry an `id`, and code's components their `pack`), so a host's page and the frame documents it serves are upgraded together; a frame document embedded without `sandbox`, or opened on its own, runs nothing; an `ImageGate` outside a page throws without `base`.
- **0.10.0:** the spec's draft `1.0-draft.18`. A framed use is laid out as in the page: its frame sits over a box the page sizes, which takes the component's natural size, so a use with a `width` and a border no longer scrolls ([sizing a component in its box](https://github.com/comp-markdown/compmd/blob/main/docs/sizing-components.md)). A frame's root takes its box's type, and a document's own fonts reach the frames: a page frame gets their files from the host's page, as it gets images, and a use frame those its box's type names; the frames' policies allow fonts as `blob:`. A pack's links and images reach its files in both page modes and in every frame, from where the bundle serves the packs, and the images of a pack fetched from a registry while the document is open show from `blob:` URLs (`packImages`, which `@compmd/registry`'s `resolvePacks` gives as `images`). `refusedStyle`, in `HostEvents` and as a view's event, reports an inline style the host's page refused while trusted components were mounted there, naming the component whose box holds it, since the spec now promises that inline styles apply in a component's box. Breaking: the frames speak the sandbox protocol's version 3 (a use's `size` is its component's natural size; `box`, `type-style`, and the level's `packs`), so a host's page and the frame documents it serves are upgraded together.
- **0.9.0:** the spec's draft `1.0-draft.17`. The host's own code highlighter, `highlight`, in both page modes, so a page shows its editor's colours; without it, Shiki, now made once in the host's page for the page and all its frames, which ask it for each block's tokens, only of what it sent them, one block a task ([the host's code highlighter](https://github.com/comp-markdown/compmd/blob/main/docs/host-highlighter.md)): in WebKit, ten frames block the page 0.4 s instead of 2.8 s. A host may allow every origin for documents it publishes itself (`origins: { configured: "any" }`, and `"any"` in `allowOrigins` and `loadData`), so no image or data asks the reader. Breaking: the frames speak the sandbox protocol's version 2 (`highlight`, `highlighted`), so a host's page and the frame documents it serves are upgraded together; the frames load no highlighter and their policies no longer allow `'wasm-unsafe-eval'`; a host's page in frame mode loads `highlight.js` from where the frames are served, which `cspFor` allows.
- **0.8.0:** printing (`view.print()`, a component's `print: fallback`); a host's own URL schemes (`ownSchemes`, `ownImages`); a document's remote images asked about with its data's answers (`origins`, `ImageGate`); examples' own components and inputs (`exampleSet`); compiled code kept by its source (`CompiledCache`). A code block's lines through `view.lines()`, and `view.lineHeights()` to size them. Code highlighted with one Shiki for the views of a page, a block at a time, those on screen first, with Oniguruma where the page compiles WebAssembly and outside Chromium (the frames' policies allow it, and `shikiHighlight({ webAssembly: true })` asks for it), and `settled()` waits for it. Many views in one page share one stylesheet and read the colour scheme only when a frame or component needs it. Breaking: `shikiHighlight` gives tokens, which the renderer draws; the frames speak `@compmd/render`'s frame protocol version 5, so a host's page and the frame documents it serves are upgraded together.
- **0.7.1:** the same as 0.7.0; its homepage and links name the website's new address, [compmd.dev](https://compmd.dev/).
- **0.7.0:** on the hosting bundle ([hosting](https://github.com/comp-markdown/compmd/blob/main/docs/hosting.md)): `createSandbox` takes the bundle's `frames` and `modules`, paths `@compmd/vite` gives in `virtual:compmd`, under the origin the host's adapter gives (`globalThis.__COMPMD__.origin`), so a page passes nothing; `modules` may answer a module's path under that origin; a pack's source component compiled ahead loads by its place; `buildFrames({ source, packs })` names where the packs are served beside the frames, so a frame on a host's own scheme loads their modules; `compile`, for a host's build; the hosting check, `@compmd/sandbox/check`, which every host runs, and the serving contract's `CONTRACT_HEADERS`. Breaking: the page is given an origin, no longer a `base` (`__COMPMD__.base` is gone), and the frames are served under a hash of their files.
- **0.6.0:** frames served on a scheme of the host's own load in WebKit (`buildFrames({ source })`, which each `'self'` of their policies names too); `buildHashedFrames`, which builds them at a path named by their content and writes `frames.json`; `base` may be left out where the page was given one (`tauri-plugin-compmd` gives it); a frame that never loads its runtime says so: the page, a use and the compile frame each fail after a bound (`unloaded`), with an error naming the frame document, and the use shows its fallback.
- **0.5.0:** where each line is (`view.lines()`, and the `layout` event); when the page has settled (`view.settled()`, the `settled` event, `data-compmd-settled` on the container), each frame reporting up the tree; Shiki and Temml shipped once, a host-mode page loading the frames' `highlight.js` and `math.js`, so the app's own bundle has neither. Breaking: the frames speak `@compmd/render`'s frame protocol version 4, so a host's page and the frame documents it serves are upgraded together.
- **0.4.0:** code blocks that show as code highlighted by Shiki, in light and dark (`shikiHighlight`, and CompMD's own grammar as `@compmd/sandbox/grammar`); where the page came from, through the view (`view.reveal`, `view.rectsAt`, `pointed`); a document's own images in frame mode, fetched by the host's page; the reader asked before data from a new origin, and the answer remembered (`loadData`); math typeset in host mode too; `host` for trusted components, as permissive ones get it, and `view.emit`; each failure naming its use, and `recovered`. Breaking: the frames speak `@compmd/render`'s frame protocol version 3, so a host's page and the frame documents it serves are upgraded together.
- **0.3.0:** the observer, for developer tools (`view.observe`).
- **0.2.1:** a frame the browser doesn't render (below the fold, or too small to see) sized to its content.
- **0.2.0:** the first version.

## Commands

```sh
pnpm install         # in the repository root
pnpm build           # ESM and types into dist/, and the frame runtime and shared libraries into dist/frames/
pnpm test            # unit tests in Node, and browser tests in Chrome and WebKit (build first)
pnpm lint            # eslint and the type check
```

The browser tests drive the installed Chrome and Playwright's WebKit (`pnpm exec playwright install webkit`).

## Serving the frame documents

**A host on the bundle** ([hosting](https://github.com/comp-markdown/compmd/blob/main/docs/hosting.md)), which `@compmd/vite` builds from this package (or `buildBundle` for a host without Vite), gives its page the bundle's paths and the origin it is served at, and names nothing else:

```ts
import { createSandbox } from "@compmd/sandbox";
import { sandbox } from "virtual:compmd"; // { frames: "frames/<hash>/", trusted, modules }, and `origin` for a web app

const view = createSandbox({ ...sandbox, page: "host" }).open(container, { components: processed.hostComponents });
```

The origin is the app's `compmd/` folder for a web app, which `virtual:compmd` gives; a desktop app's adapter gives its own scheme's on the page instead, `globalThis.__COMPMD__ = { origin: "compmd://localhost" }`, and so does a server that writes it. `modules` answers a module's path under the origin, `{ path: "packs/<place>", integrity }`, which the sandbox makes a URL. Without the bundle's `frames` and an origin, and without a `base` (below), `createSandbox` throws, saying so.

**A host that builds the frames itself** serves the sandbox's own documents, from its origin or another, and gives `createSandbox` their `base`:

```ts
// at build time, in Node
import { buildFrames, buildLibraries, readLibraries, RUNTIMES } from "@compmd/sandbox/build";

const imports = await buildLibraries([{ name: "d3", imports: ["d3"] }], { root, out: "public/sandbox/libs", shared: RUNTIMES });
const libraries = await readLibraries("public/sandbox/libs");
const definition = await buildFrames({ out: "public/sandbox", imports, libraries });
// definition: { runtimes: [{ name: "react", version: "19.3.0", imports: […] }, …], libraries: [{ name: "d3", version: "7.9.0", imports: ["d3"] }] }

// The processor's request: it reports a runtime the frames don't have (W102) and a pack's unmet peerDependencies (W121).
const named = ({ name, version }) => ({ name, version });
request.policy = { ...request.policy, runtimes: definition.runtimes.map(named), libraries: definition.libraries.map(named) };
```

`buildFrames` writes `strict.html` and `permissive.html`, each with its policy and the import map, next to the frame runtime and the runtimes of the spec's bindings (React 19, React DOM, Svelte 5). `buildLibraries` adds libraries the host offers its documents' components; without it they have the runtimes alone. What component code may import is spec §7.6: these runtimes and libraries, and nothing else. `buildFrames` gives the frames' **library definition**, each runtime and library with its version and import names, whose names and versions are the processor's `policy.runtimes` and `policy.libraries`. It writes it to `library-definition.json` there too, which `libraryDefinition` reads, for a host that builds its frames ahead and makes requests later. A pack's build leaves out `RUNTIMES`' import names. The documents work wherever they are served. Where a host can set headers, it MUST serve them with `Content-Security-Policy: sandbox allow-scripts`, so they are sandboxed even when opened outside a frame (`runCheck` fails a host that doesn't). The frame runtime also starts only in a sandboxed frame, whose origin is opaque: embedded without `sandbox`, or opened on its own, a frame document runs nothing and says why in the console. That is what holds on a host that can't set headers, such as GitHub Pages.

**On a scheme of the host's own** (a desktop app's, such as Tauri's custom URI schemes), a host names where it serves the frames: `buildFrames({ out, source: "app://localhost/frames/" })`. A frame is sandboxed, so its origin is opaque, and WebKit (Safari, macOS and Linux webviews) reads `'self'` in it as the frame document's origin only over http and https: on any other scheme `'self'` matches nothing, and the frame can't load its own runtime. With `source`, the frames' policies name it beside each `'self'` (scripts, styles and fonts), and a permissive frame's second policy does too. A host that serves packs' built modules on the same scheme names where too, `packs: "app://localhost/packs/"`, beside `source`, so a frame loads them by their URL; the bundle's build names both. It is a scheme, a host and a path, never a bare scheme, so the frames load nothing else the host serves on that scheme; `frameSource` checks one. Over http and https it isn't needed.

## Checking a host

Every host runs one check, in its real browser or webview ([hosting](https://github.com/comp-markdown/compmd/blob/main/docs/hosting.md), decision 11): `@compmd/sandbox/check` draws a small document of its own in the host's page and asks the host for the frames' files, and reports what passed and what failed, for the host to turn into an exit code or a test.

```ts
import { runCheck } from "@compmd/sandbox/check";
import { sandbox } from "virtual:compmd";

const report = await runCheck({
  container,                                   // where it draws, in the host's page
  frames: sandbox.frames,                      // the bundle's frames, under the origin (`__COMPMD__`, or `origin`)
  modules: sandbox.modules,                    // and the host's store's, for a stored pack
  hostApi: ["__TAURI_INTERNALS__"],            // what a frame must not see: the host's API
  packs: [{ place: bundled, params }, { place: stored, params }],   // modules that must load by URL and draw
  registry: { pack: "@comp-markdown/badge" },  // with `fetch: "host"`: a pack its registries have
});
// report: { ok, passed: [...], failed: ["a strict frame's `fetch` is refused: it fetched the frames' own document", ...], skipped: [...], message }
```

It checks that the page's `frame-src` refuses a frame of another origin, since only the page's policy keeps a frame that navigates itself from taking data elsewhere in its URL; that a strict frame loads from the origin, and that in it the origin is opaque, `fetch` is refused, and neither the host's API nor WebKit's `ipc` message handler is there (which no policy governs); that a code block is highlighted, so the page loads the frames' `highlight.js`; that each pack's module comes by its URL and draws; that the frames' files arrive with the contract's headers (`CONTRACT_HEADERS`), and that a path outside the contract is a `404` the page can read. The host's page allows `connect-src` and `script-src` to the frames (`cspFor`) for it, as it must anyway.

A host that fetches registry packs through itself (`fetch: "host"`) names a pack its registries have (`registry`), and the check asks its `registry/` proxy for it: the pack's metadata comes, every tarball's URL is the proxy's own, and a tarball comes through it. Without `registry`, the report lists the proxy under `skipped`. What the proxy sends the registry, and that it never fetches a tarball from another origin, the page can't see: those are the proxy's own, tested with `@compmd/registry`'s `registryProxy` and `compmd-host`'s `registry::Proxy`.

## A document's page

```ts
import { cacheStorage, createSandbox } from "@compmd/sandbox";
import { react } from "@compmd/render/react";

const sandbox = createSandbox({
  base: "/sandbox/",                          // where the frame documents are served
  page: "host",                               // or "frame", the default
  trusted: { stars: react(Stars) },           // the host's own components; host mode only
  host: { rating: (product) => ratings.get(product) },   // what trusted components, and permissive packs given `host`, can call
  modules: (module) => ({ url: `/packs/${module.pack}@${module.version}/${module.path}`, integrity: hashes[module.path] }),
  packs: "/packs/",                           // where the packs' files are: a pack's own images and links (spec §12.3), in the page and its frames; under the origin, `packs/`, without it
  packFiles: (place) => resolved.files(place), // a registry pack's images and fonts' files, which nothing serves under `packs`: `resolvePacks` gives them
  ownSchemes: ["app"],                        // the app's own links and images, `[Books](app:item/7)`, `![Cover](app:file/3)` (spec §15)
  ownImages: (src) => files.image(src),       // the file of an `app:` image, a Blob; a click on an `app:` link comes as `link`
  origins: { configured: ["https://cdn.example.com"] }, // remote images and files of other origins are asked about first (spec §15)
  fileCap: 10_000_000,                        // the largest file a component reads, in bytes (25 MB without it)
  openFile: (url, name) => app.save(url, name), // a component's `open` after a reader's click; without it, a download or a link
  compiled: cacheStorage(),                   // where compiled code is kept by its source (the default); `null` keeps none
});

const view = sandbox.open(container, {
  components: processed.hostComponents,
  resolve: (to) => new URL(to, documentUrl).href, // the document's relative links, images and fonts' files, against its own address
  files: (url, kind) => app.readFile(url),        // or the file of a relative image, font or file param itself, by that address; undefined loads it
  wikiLink: (target) => app.pageOf(target),       // the address a wiki link's target stands for, in host mode; without it, one shows its label
});
view.render(processed.expanded);              // or view.splice(splices, change, { replace, inputs })
view.on("set", ({ input, value }) => rerender({ [input]: value }));
view.on("link", ({ url }) => confirmAndOpen(url));   // a reader's click; show the URL before opening it (spec §15)
view.on("error", ({ component, reason, code, message, use }) => report(use, component, code ?? reason, message));   // code: W118 (threw or failed), W121, W133 (a file that can't be had)
view.on("recovered", ({ use }) => unreport(use));   // a use that failed draws again
view.on("refusedStyle", ({ component, directive }) => warn(component, directive));   // your page refused a trusted component's inline style
view.components(next.hostComponents);         // when the document's components change
view.styles(["/sandbox/docs.css"]);           // the host's stylesheets, served from the frames' origin
view.theme(tokens);
view.scheme();                                // after the host switches its own theme, with a class or a stylesheet
view.emit("ratings-changed", { product: "p-1" });   // an event to every component given `host`
view.reveal(offset);                          // scroll to what the text at a code-point offset drew, and mark it
const boxes = await view.rectsAt(offset);     // its boxes, in the host's viewport
view.on("pointed", ({ source }) => moveCaret(source));   // what the reader clicked came from there; asks for clicks
view.on("layout", async () => {
  for await (const { line, rects } of view.lines()) place(line, rects);   // where each line is, from the container's top left
});
view.lineHeights(new Map([[4, 45]]));         // line 4 of a code block at least 45px tall, as a diff's other side
view.destroy();
```

**`trusted`** mounts the host's own components in its page, by name: those the processor lists as trusted. A component the host implements, a signature fence alone in an ambient pack (spec §7.1), comes in `hostComponents` with no language and no code, and runs only by its `trusted` mount, when the configuration makes its pack trusted. Of a strict or permissive pack, its uses show their fallbacks, with an error `not-here`: your page's code never goes into a frame. A trusted component with no mount in `trusted` shows its fallback, with an error `missing`.

**`host`** (spec §7.4) is the same for a trusted component in the host's page and a permissive one in its frame, so one component works at either level: `host.call(name, ...args)` calls the host's function of that name and resolves with what it returned (the arguments and the result must be copyable, since a frame's cross a port), and `host.on(event, listener)` hears what `view.emit(event, data)` sends, until the function it returns is called. A name the host doesn't give fails the call. Strict components never get `host`, nor hear its events. `HostClient` is its type, for a component written in TypeScript.

**Which component calls.** A host that applies its own rules per pack, or names the component when it asks the reader about an action (spec §15), gives `host` as a function of the caller instead of one object: the runtime calls it with each `Caller` it serves and uses the API it returns for that caller alone. A permissive frame's caller is made each time the frame loads, a trusted use's when it mounts. A `Caller` is what the runtime knows, never what the component says of itself: the component's name, its pack and the pack's version where the processor gives them, its level, and `element`, the use's box in the host's page, to highlight or scroll to the use that acts. The host's events still reach every caller.

```ts
const sandbox = createSandbox({
  base: "/compmd/",
  host: (caller) => ({
    send: (to: string, file: string) => askReader(`${caller.pack ?? caller.component} sends ${file} to ${to}`, caller.element),
  }),
});
```

**Failures and recoveries, by use.** An `error` names the use that shows its fallback in `use`, an opaque id, when it has one: each window gives each mounted use its own, and a frame's parent puts the frame's key in front, so ids from different frames never meet. When a use that failed (W118, by `fail` or a throw in `update`) draws again after its next update, `recovered` comes with the same `use`, so a host that lists failures removes the one it listed, and keeps another use's of the same component. A frame's code could send `recovered` itself; it only clears a listing.

**Inline styles in a component's box.** The host contract promises a component that inline styles (a `style` attribute, a `<style>` element) apply in its box (spec §7.4). Every frame keeps it by its own policy. In host mode, your trusted components mount in your page, so a page whose policy refuses inline styles breaks it for them: while one is mounted, each inline style your page refuses comes as `refusedStyle`, with `component` when it was in that component's box, and without one when it was elsewhere in the page, as a library that measures in a temporary element in the page's body writes it. Keep such a component in a frame, by giving its pack a sandbox level, rather than loosening your page.

**Light and dark.** Every frame takes the colour scheme of the page around it: the view reads its container's `color-scheme` (and the reader's preference, where it allows both) when it opens, at each render, when the preference changes and when printing starts and ends, and sends it to its frames, which set it on their documents. So frames stay transparent on a dark page, their text in its colours, and every component, framed or inline, gets it as `context.scheme` (spec §7.4), with an update when it changes. A page that switches its scheme itself sets `color-scheme` on the container, or above it, and calls `view.scheme()` (or renders). In host mode, `view.scheme()` also has each use read its box's type again (a host's theme may change its fonts), and a use's frame gets it, set on its body as well as its root, over the type a host stylesheet gives a frame's body. In host mode, a view with no frame and no component reads nothing: reading an element's style makes the browser style the whole host page first.

**Many views in one page.** In host mode a host may open a view for each of its texts (a diff viewer's runs, a list of comments): the views of a page share one stylesheet and its base rules, and a view of text and code changes nothing in the page's styles when it opens, renders or is destroyed ([many pages in one document](https://github.com/comp-markdown/compmd/blob/main/npm-packages/render/README.md#the-three-layers)). Each view settles on its own, waiting for what it drew; for the page's stylesheets and fonts it looks at the page's links and its fonts, never through the whole page.

**Where the page renders** is the host's choice, never the document's:

| | `page: "frame"` (the default) | `page: "host"` |
|---|---|---|
| The page | one strict frame per document | the host's page |
| Strict components | in the page's frame, sharing it | a frame per use, its slots inside it |
| Permissive components | their fallbacks, with an error `not-here` | a frame per use, with `host` if the configuration gives it |
| Trusted components | their fallbacks, with an error `not-here` | inline, in the host's page, with `host` when the host gives one |
| Math | typeset as MathML by Temml, in the page's frame | the same, the frames' own Temml loaded into the host's page from `math.js` where the frames are served, the first time a document has math |
| Code blocks | highlighted by the host's page, which the page's frame asks for each block's tokens | highlighted in the host's page, and for each use's frame as it asks |
| The document's images | fetched by the host's page and shown from `blob:` URLs; alt text until then, and for one it can't have | loaded as any image of the host's page |
| For | hosts of others' documents with strict packs | an app with components of its own, or permissive packs |

**The basics.** The sandbox ships components of its own, `@compmd/basics` (`BASICS`, `basics`): `foldable`, `steps`, `tabs` and `tab`. The processor builds the pack's signatures in and serves it when the host lists it as ambient (spec §6.4), as `@compmd/vite` and the other adapters do unless the configuration says `"basics": false`; a document then uses them without importing anything. Their code is the host's own, shipped with the sandbox, so they run wherever a use of them is: in the host's page in host mode, and in the page's frame in frame mode, and inside a use's frame too, where one holds them in a slot. A document reads the same in both modes. Without the pack, their uses show their fallbacks.

**Tabs.** `tabs` shows one of its items at a time, the reader choosing which by its label; each `tab` in it is one, labelled by its `label`, and an item that isn't a `tab` is labelled by its place (`1`, `2`, …). A code group is tabs that each hold a code block:

````markdown
::: tabs {selected=pm}
::: tab {label=npm}
```sh
npm install @harbour/kit
```
::: /tab
::: tab {label=pnpm}
```sh
pnpm add @harbour/kit
```
::: /tab
::: /tabs
````

- **`selected`** (`input<string>?`) binds the selected tab's label to a string input (`pm: string = npm` under `md.inputs`): the tab it names shows, and the reader's choice sets it, so every group bound to it switches together. Unbound, each group keeps the reader's choice itself, the first tab at first.
- **The keyboard** is the ARIA tabs pattern's: one tab of the list is in the tab order, the arrow keys move between the tabs (turned round in a right-to-left box) and show each as they go, and Home and End go to the first and last.
- **On paper** every tab prints, in order, under its label, and the tab list doesn't.
- **Its look** is in one constructed stylesheet the first use adopts, in the document or shadow root it is in, kept for its life: the tab list's rule and the selected tab's mark take the theme's `--compmd-border-subtle-color` and `--compmd-accent`.
- **Its fallback** is its slot, as any container's (spec §4.5): in a processor without the pack each tab shows its content, without its label; a plain Markdown renderer shows each `::: tab {label=…}` line, the label in it.

**Foldable.** `foldable` is a section the reader folds and unfolds, its content under its `summary`; `open=true` unfolds it at first:

```markdown
::: foldable {summary="The tide times are an hour off"}
The table is in the port's own time zone, summer time included.
::: /foldable
```

- **The reader's choice stays** until the document's `open` changes: a render with the same `open` doesn't fold back what the reader unfolded.
- **It is a button and the content it controls** (the ARIA disclosure pattern: `aria-expanded`, `aria-controls`), not HTML's `<details>`, of which a browser lays out nothing while it is closed. Folded, the content is `hidden="until-found"`, so the browser's find in page unfolds it at a match.
- **On paper** it prints open, without its marker.
- **Its look** is on the basics' stylesheet, as tabs' is: a marker that turns as it unfolds (still where the reader asks for less motion), the focus ring in `--compmd-accent`.
- **Its fallback** is its slot: in a processor without the pack its content shows without its summary.

**Steps.** `steps` draws an ordered list in it as numbered steps, for a how-to: each item a number in a circle, on the line that joins them, numbered from the list's start (`3.` starts at 3). Anything else in it shows as it is.

```markdown
::: steps
1. **Name your port** in `harbour.json`.
2. **Fetch its soundings** once.
3. **Draw its chart.**
::: /steps
```

- **Its fallback** is the numbered list itself, so a processor without the pack and a plain Markdown renderer show the same steps, numbers and all.
- **The list stays a list** to screen readers (`role="list"`, which some drop with its markers), and its items are kept whole across pages on paper.
- **Its look** is on the basics' stylesheet: the circles in `--compmd-accent`, the line in `--compmd-border-subtle-color`.

**Each component's level** comes from the processor (`HostComponent.trust`, set by the host's configuration, spec §6.4), and so does its pack (`HostComponent.pack`): a permissive pack's frame gets that pack's permissive code and strict code only, so the network and `host` one pack is given reach no other code, and another permissive pack's use in its slot shows its fallback (`not-here`). So does a built module's place (`module`), which `modules` turns into a URL and the file's hash: the frame loads it with `<script integrity>`, so a file that doesn't match never runs. A host whose page holds the file, already checked, as a resolver of registry packs does, gives it instead: `modules: (module) => ({ code: blob })`. The frames load it as a `blob:` module, sharing the `Blob`'s bytes, and with no network; the module must be one file ([packs from a registry](https://github.com/comp-markdown/compmd/blob/main/docs/packs-from-a-registry.md), R2). The library packs a pack's components import (`HostComponent.libraries`) are asked of `modules` the same way, and must be given as code: each frame loads each library once, as a `blob:` module, and writes the components' imports of it as its URL, so the packs in a frame share one copy ([sharing library packs](https://github.com/comp-markdown/compmd/blob/main/docs/sharing-library-packs.md)). A built module given by its URL can't import them. Source (JSX, TSX, Svelte, TypeScript) is compiled in a hidden compile frame that runs no components, and the output kept by SHA-256 over the language, the runtime, the compiler's version and the source, in `compiled` (the page's Cache Storage by default): the same source in another document or view isn't compiled again, nor is a compile frame started for it, and an upgraded compiler misses what the old one kept. Kept output is still code from a sandbox: it runs where its source would. A host compiles ahead instead: for a pack's source component the processor gives its `place` too, and `modules` is asked for it first, so a module `@compmd/vite` compiled at build (`<path>.js`, a Svelte component's styles in its `css` export) loads by its URL, checked, and mounts through the component's binding. One that imports library packs is always compiled from its code.

**A document's images in frame mode.** The page's frame has no network, so its own Markdown and raw HTML images can't load there. The host's page fetches each image of the trees and splices it sent the frame, a relative `src` against its own address as in host mode, without credentials or a `Referer`, and gives the frame the file, which it shows from a `blob:` URL; the frame's policy stays as it is, so component code in it still loads nothing. Code in the frame could ask for an image too, so the host's page gives only those of the trees it sent. The alt text shows while an image loads, and stays when it can't be had: missing, not an image, or from another origin whose server doesn't allow the host's page to read it (no `Access-Control-Allow-Origin`), which an image element would still have shown. Remote images load without asking the reader, as in host mode.

**A document's relative destinations.** The processor writes a document's relative links, images and fonts' files relative to the document (spec §12.3), so without `resolve` they load against the page's URL. A host whose document is elsewhere, at a review's revision, beside another document in one page, or in an app's own storage, gives each view `resolve`, the address each one stands for, as `@compmd/render`'s (a fragment, a URL with a scheme and a pack's own file are never resolved). In host mode the page renders with it; in frame mode the frame names each as the document has it, and the host's page resolves it before it fetches a file or sends a `link`. Where the page can't load an address, `files` gives the file: asked only for the addresses an image or font resolved to, it gives a `Blob` (an image's of an `image/` type) or `undefined`, and the page then loads the address. Remote addresses still pass the image gate.

**Where the page came from.** An editor or a review tool links what the page shows to the text that made it, as `@compmd/render`'s page does ([where the page came from](https://github.com/comp-markdown/compmd/blob/main/npm-packages/render/README.md#where-the-page-came-from)), the same in both modes, from a tree processed with `origins: true`:

- **`view.reveal(offset)`** scrolls the page, as little as it takes, to what the text at `offset` drew, and marks it for 1.5 s with the class `compmd-revealed`, an outline in the theme's accent. An editor calls it when the reader moves the caret.
- **`view.rectsAt(offset)`** resolves with the boxes of what it drew, one per element, in the host's viewport, as `getBoundingClientRect()` gives them, for a host that draws its own marks over the page. In frame mode the frame measures them and the view adds where the frame is.
- **`pointed`** gives the range of the text that made what the reader clicked (`{start, end}`, in code points, `Source`): an editor moves its caret there. A page reports its reader's clicks only to a host that listens: the first `pointed` listener asks for them. The click goes on as usual, so a link still comes as `link`.
- **`view.lines(from?)`** is an async generator of each line of the text that draws something, from line `from`, with the boxes it shows in, `{line, rects}`, each rect `{x, y, width, height}` in CSS pixels from the view's container's top left corner, by `@compmd/render`'s rules ([where each line is](https://github.com/comp-markdown/compmd/blob/main/npm-packages/render/README.md#where-each-line-is)), for a gutter of line numbers. Each line is measured as the loop reaches it, so a gutter that stops at the bottom of what shows measures no more; in frame mode the frame measures a batch at a time and the view adds where the frame is in the container. A use in a frame of its own (host mode) is placed as a whole, on its first line. **`layout`** says when to ask again: after a render or splice is painted, when the page or a frame in it changes size, when fonts load. In frame mode the page scrolls inside its frame, which the host doesn't see: its places are of the frame's page as if it weren't scrolled.
- **`view.lineHeights(heights)`** makes the code blocks' lines `heights` names, a map from their line in the text to CSS pixels, at least that tall, through later renders and splices, until the next call; an empty map gives each line its own height back. For example, a host that shows a diff's two sides in two views keeps their lines level: `lines()` of each, then each line as tall as the taller of its two. In frame mode the frame sizes them. Lines that aren't a code block's are left as they are. How a block's lines are drawn is `@compmd/render`'s own, so a host sizes them through this call, not through their markup.
- **`view.filesChanged(urls)`** says the files at `urls`, absolute as the page resolves the document's destinations, changed: the view forgets what it kept of them, and each image and use with a file param that loads from one asks for it again, in both modes and in the frames' uses, keeping what it shows until the new file comes. An editor's preview calls it when a file it served is saved.

Offsets are of the text of the last render or splice, and the calls come after the renders and splices sent before them. In frame mode the frame's code may be untrusted: what it sends as a source or a box is checked to be numbers, but a frame's code could still report a click that wasn't, so a host only moves a caret with it. A click inside a use's own frame (a strict or permissive use in host mode, a nested use) isn't seen by the page around it, and gives nothing.

**When the page has settled.** A view's page keeps moving after `render()` returns: each frame takes its height once it has drawn and reported it, its own frames later still, components that draw late (a diagram, data through `host`) later again, and code blocks once they are highlighted, a block at a time. Tests, printing and scrolling to a link's target wait for it to stop:

```ts
view.render(processed.expanded);
await view.settled();                          // every use drawn, every frame sized: safe to click, print, scroll
view.on("settled", () => print());             // each time it settles again, after a render or a late drawing
```

- **Settled** is, after the latest render or splice: every use in the host's page and in every frame, at any depth, mounted or showing its fallback; every promise a component gave `busy` settled (spec §7.4); every frame's own frames settled and every frame's last reported size applied; the page's images and stylesheets loaded or failed, and its fonts loaded; then one animation frame in which nothing moved (`@compmd/render`'s `layout`, [where each line is](https://github.com/comp-markdown/compmd/blob/main/npm-packages/render/README.md#where-each-line-is)).
- **`view.print()`** prints the page as paper shows it: light, once the page and every frame have redrawn for it and the view has settled; then the scheme is put back. A component whose signature says `print: fallback` prints its fallback, in both modes. A reader's own ⌘P prints at once, light, without waiting ([docs/printing.md](https://github.com/comp-markdown/compmd/blob/main/docs/printing.md)).
- **`view.settled()`** resolves the next time that holds, at once if it does; a render or splice after it makes it wait for that one. It covers the code blocks' highlighting, which the `rendered` event doesn't: `rendered` comes once the page's text and uses are in place, before any block has its tokens, so a host that must know when that work is over waits for `settled()`. A view destroyed meanwhile highlights nothing more: the block being highlighted isn't drawn, and its highlighter is told (`CodeHighlighter`'s `signal`), so Shiki doesn't tokenize it once its grammar loads. **`settled`** comes each time the view settles again. The container has the attribute `data-compmd-settled` while it is settled, so a browser test waits for it without reaching into the app: `await page.locator("#page[data-compmd-settled]").waitFor()`.
- **What can't hold it forever:** a frame that hangs is stopped (W118) and counts as settled; a `busy` promise, a frame that never loads, and a frame that never says it settled count after 10 s (`BUSY_MS`); a frame that reports settled early, or never reports a size, moves the page later, which `layout` says. A frame's code can only make `settled` come early or late, never change what the page shows.
- **Not for drawing a gutter:** what moves the page comes as `layout`, which a gutter follows; `settled` is for waiting until it stops.

**Frames only go down in trust.** The host's page holds permissive and strict frames; a permissive frame holds strict ones; a strict frame holds none. A permissive or trusted component in a strict container's slot shows its fallback, with `not-here` naming why; write such a container in CompMD, or make it the host's own.

## Code blocks

Every code block that shows as code is highlighted, wherever a page renders (the page's frame, a use's frame, the host's page): one of a language no code renderer draws, and a code renderer's fallback, when its component is missing or fails (spec §7.7). **The host's page highlights them all** ([the host's code highlighter](https://github.com/comp-markdown/compmd/blob/main/docs/host-highlighter.md)): the frames load no highlighter, and ask the host's page for each block's tokens, which it gives only for a block of what it sent that frame, one block a task for all the page's frames together. A block shows its text until its tokens come, and keeps it for a language the highlighter doesn't cover, on a failure, and when the host's page doesn't answer within the sandbox's `timeout`; `settled()` waits for the tokens.

- **The host's own highlighter,** `highlight`, a `CodeHighlighter` of `@compmd/render`, gives the same colours as the host's editor, or languages Shiki doesn't ship: `createSandbox({ highlight: (code, language) => editorTokens(code, language) })`, each line's tokens with a colour for each scheme, or `undefined` for a language it lacks. It runs in the host's page, for the page's own blocks and for every frame's.
- **Without it, Shiki,** with one of two engines ([WebAssembly in the frames](https://github.com/comp-markdown/compmd/blob/main/docs/webassembly-in-the-frames.md), decision 2): Oniguruma, as WebAssembly, where the host's page compiles it (it allows it with `'wasm-unsafe-eval'`, which `@compmd/vite`'s `cspFor` gives), except in Chromium; its JavaScript regex engine in Chromium (told by `navigator.userAgentData`) and in a page that refuses WebAssembly. In WebKit the JavaScript engine compiles each regex the first time it runs, which blocks the page for about a second on a first TypeScript block, where Oniguruma takes 60 ms; in Chromium the JavaScript engine is as fast, and Oniguruma would cost each frame 85 ms more ([the spike](https://github.com/comp-markdown/compmd/blob/main/spikes/highlight-perf/README.md)). The JavaScript engine leaves out a grammar's patterns it can't translate, so a block may be highlighted a little differently in Chromium. A host that gives `shikiHighlight` itself chooses with `shikiHighlight({ webAssembly: true })`. Its core and engine load the first time a page has a code block; each language's grammar the first time a block of it shows. Until then, and for a block it can't highlight, the text shows as it is. A block is highlighted again only when its text changes. The highlighter gives each line's tokens, and `@compmd/render` draws them into the line's element, which is its own, so a line's height (`view.lineHeights`) holds before and after the tokens come.
- **Light and dark:** GitHub's themes, as the website's spec page. Each token has its colour in both, which the renderer sets as `light-dark(light, dark)` through the CSSOM, so it follows the `color-scheme` every frame takes from the page around it, with nothing drawn again when it changes.
- **CompMD's syntax** shows in `md`, `markdown` and `compmd` blocks, by CompMD's TextMate grammar ([`@compmd/textmate`](https://github.com/comp-markdown/compmd-grammars/tree/main/textmate), the one VS Code uses): component lines, inline components, params, expressions, interpolation, wiki links and math, with a document's frontmatter as YAML or TOML. A `compmd` block with a `---` line past its first is a definition's signature and body, its signature shown as YAML. An interpolation takes GitHub's colour of a constant, which its themes don't give its scope. The website's spec page and `@compmd/blog` use the same grammar and themes, `@compmd/sandbox/grammar` (`COMPMD`, `githubThemes`, `asWritten`).
- **The languages, by the fence names that mean them:** C (`c`), C++ (`cpp`, `c++`), C# (`csharp`, `c#`, `cs`), Java, Kotlin (`kotlin`, `kt`, `kts`), Scala, Swift, Objective-C (`objective-c`, `objc`), Go, Rust (`rust`, `rs`), Zig, Dart; Python (`python`, `py`), Ruby (`ruby`, `rb`), PHP, Perl, Lua, R, Julia (`julia`, `jl`), PowerShell (`powershell`, `ps`, `ps1`, `pwsh`), shell (`shellscript`, `bash`, `sh`, `shell`, `zsh`), Batch (`bat`, `batch`, `cmd`); Haskell (`haskell`, `hs`), Elixir, Erlang (`erlang`, `erl`), Clojure (`clojure`, `clj`), F# (`fsharp`, `f#`, `fs`), OCaml; JavaScript (`javascript`, `js`, `cjs`, `mjs`), TypeScript (`typescript`, `ts`, `cts`, `mts`), JSX, TSX, HTML, CSS, SCSS, Less, Svelte, Vue, Astro, GraphQL (`graphql`, `gql`); JSON, JSONC, JSON5, YAML (`yaml`, `yml`), TOML, INI (`ini`, `properties`), XML, CSV, SQL, Protocol Buffers (`proto`, `protobuf`); Dockerfile (`docker`, `dockerfile`), Makefile (`make`, `makefile`), CMake, HCL, Nix, Nginx; Diff, Markdown (`markdown`, `md`), CompMD (`compmd`), LaTeX, Mermaid (`mermaid`, `mmd`), MATLAB, Groovy, Solidity. A name is any case; any other language stays plain.

**One copy, the frames'.** Shiki and Temml are built once, with the frame runtime (`dist/frames/`): the frames load Temml, and the host's page loads both, from `highlight.js` and `math.js` where the host serves the frame documents (`base`), which share their chunks with the runtime. So the host's own bundle has neither, and a page and its frames load the same files, which the browser caches once. Every view of the page and every frame shares one highlighter, so Shiki is made once and each grammar loads once, however many views and frames the page has: one each made the page pay for each grammar again in every view or frame, which in WebKit blocked for seconds: ten frames' Shikis blocked the page 2.8 s, one in the host's page 0.4 s ([the host's code highlighter](https://github.com/comp-markdown/compmd/blob/main/docs/host-highlighter.md)). A host's page in frame mode loads `highlight.js` too, so its content security policy allows scripts from where the frames are served, as `cspFor` gives. A host that renders a page itself with `createPage` and gives it `shikiHighlight()` or `temmlMath()` bundles its own; one that renders many pages makes one `shikiHighlight()` and gives it to them all. A host's page with a content security policy allows scripts from where the frames are served. A library the sandbox comes to load next is added the same way: [libraries in the sandbox](https://github.com/comp-markdown/compmd/blob/main/docs/libraries-in-the-sandbox.md) has the steps.

**What it costs.** Measured on the frame documents' build (`dist/frames/chunks/`, gzipped at level 9), of what a host serves: Shiki's core is 34.6 KB, its JavaScript engine 19.6 KB, the two themes 4.9 KB, and the 63 grammars 406 KB, about 465 KB in all. A page loads the core, the engine, the themes and the grammars of its blocks: about 75 KB for one with a JavaScript block. Oniguruma is 2.5 KB and its WebAssembly 230 KB, which a page that runs it loads instead of the JavaScript engine. Most grammars are 1 to 15 KB; the largest are C++ (52.9 KB), PHP (27.9 KB), Objective-C (22.7 KB), JSX, TSX, JavaScript and TypeScript (about 16 KB each, each with what it embeds).

## Asking before data from a new origin

A host that fetches remote data while a reader views a document must ask the reader the first time a document needs an origin the reader hasn't decided on, and remember the answer (spec §8.6). `loadData` does it in the host's page, never in a frame: it asks about new origins, then fetches from the allowed ones, without credentials or a `Referer`, and gives what the request takes.

```ts
import { loadData } from "@compmd/sandbox";

const { remote, disallowed } = sources(request);          // the URLs a render needs: of allowed origins, and of others
view.render(process(request).expanded);                  // meanwhile, a new origin is F028 and shows its fallback
const loaded = await loadData([...remote, ...disallowed], { configured: request.allowedOrigins ?? [], document: title });
view.render(process({ ...request, ...loaded }).expanded); // { allowedOrigins, remote }: the origins are checked again
```

A host that fetches on its own uses `allowOrigins(urls, options)`, which asks and gives the allowed origins alone. With no reader to ask (a server, a build), give an `ask` that denies: nothing is fetched then but from the configured origins.

A host that publishes its own documents, such as a static site or a blog, may allow every origin instead (spec §15): `configured: "any"`, here and in the view's `origins`. Then no origin of the document's data or images is asked about, and `loadData` gives `allowedOrigins: "any"`. A host that shows documents others write keeps naming its origins: the question is what keeps such a document from reaching an origin its reader hasn't agreed to.

- **Configured origins** are never asked about. Every other origin is asked about once, however many renders need it at once, and the answer, allow or deny, is kept per origin for every document: in `localStorage` by default (`localAnswers()`), or in a store the host gives (`answers`), such as one on its server.
- **The question** is a plain `<dialog>` (`askWithDialog`): *This document wants to load data from api.example.com. Allow?*, with what the site learns, the values the reader picked, and the buttons *Allow* and *Don't allow*. A host asks in its own UI with `ask`, and `originQuestion(origin)` gives the words.
- **Changing an answer:** `localAnswers().list()` gives every answer, and `forget(origin)` makes the next render ask again, for a page where the reader reviews them.

**Images too** (spec §15, [docs/remote-images.md](https://github.com/comp-markdown/compmd/blob/main/docs/remote-images.md)). A document's remote images are fetches at view time as well, asked about with the same answers: one answer per origin covers its data and its images. The view's `origins` option takes what `loadData` takes (`configured`, `ask`, `answers`, `document`), and every image the page draws, in both modes, passes its gate (`ImageGate`): one on the host's page's own origin, its `src` read against the page's base as the browser loads it (so `//tracker.example/p.png` is the tracker's, not the page's), one of the host's own schemes and one of a configured origin show; one of an origin the reader allowed shows; any other is asked about the first time it is drawn (*This document wants to show images from photos.example.com. Allow?*). Until its origin is allowed, it shows its alt text with a button, *Show images from photos.example.com*, which asks again; then every image of that origin shows. In frame mode the frame never draws the question: its button asks its parent, which asks only about an origin of images it sent that frame, not again for a minute after a refusal, and keeps the reader's stored answer until they give a new one (`ImageGate.askAgain`), so code in the frame can't erase it. A host with no reader gives an `ask` that refuses: its pages show remote images only from configured origins.

**A use's files** (spec §7.4, [files in the sandbox](https://github.com/comp-markdown/compmd/blob/main/docs/files-in-the-sandbox.md)). A component's `file` param gets a `File`, or its details (`name`, `type`, `size`, `modified`) when it is declared `read: false`; a `url` param gets its address. The host's page gets each file, in both modes: from the host's own schemes (`ownImages`, which gives any file of them), a registry pack's (`packFiles`), the view's `files`, or fetched without credentials or a `Referer`, a remote one only once its origin passes the image gate, with the same answers as images. A file of another type than the param's `accept`, or larger than `fileCap`, can't be had: the use shows its fallback, with W133. A refused origin shows the fallback with *Show files from tabs.example.org*, which asks again. A frame never fetches: a page frame asks the host's page, only for a file param of what it was sent; a use frame gets its files with its part. A component's `open(param)` offers the file to the reader only while the host's page has a reader's click (a click in a frame counts for its ancestors), through the host's `openFile(url, name)`, else as a download of a fresh copy, or a remote one as a link.

## Observing a view

Developer tools see what a view's sandbox does ([the Developer Tools](https://github.com/comp-markdown/compmd/blob/main/docs/devtools.md), decisions 5 and 6): its frames down to those its frames make, the messages on their ports, the components mounted in each window with how long they took, and their fallbacks.

```ts
const observation = view.observe((events) => tools.update(observation.events));
observation.events;    // the last 2,000 events of the host's page and of each of its frames, in the order they came
observation.dropped;   // what was dropped, by source
observation.stop();    // the sandbox observes while an observation listens
```

Only the host's page turns it on; nothing a document, a pack or a frame sends does. Each frame records its own part once its parent asks, and reports it up: an event with `by` is the report of that frame of the host's page, which code of its level may have changed, so the tools mark it so and nothing in the sandbox acts on it. Ids are paths, `"2/1"` the first frame of the second, and a parent puts its child's id in front of each it reports, so a frame can only report on frames under it. Long values in a message are kept by size (`{ $text: length, start }`, `{ $blob: size }`), and pings aren't copied.

## In an editor

An editor that renders a document's blocks in its own widgets (CodeMirror's) uses the host runtime directly, one use per widget:

```ts
import { HostRuntime } from "@compmd/sandbox";

const runtime = new HostRuntime({ base: "/sandbox/", trusted }, { set, link, error });
await runtime.set(processed.hostComponents);
const use = runtime.mountUse(widget, node, inputs);   // inline if trusted, else in a frame of its level
use.update(nextNode, inputs);
use.destroy();
```

`runtime.mounts` is a `components` map for `@compmd/render`'s regions. A frame whose element an editor removes or moves loads again, so a component's state belongs in its params. The host's page may itself be a sandboxed frame: a frame believes only its parent.

## The protocol

`@compmd/sandbox/protocol` is the frame protocol alone, with no DOM: its messages, and each end's rules over a port (`serveParent` in a frame, `connectChild` in its parent, `connectCompiler`). `protocol.schema.json` describes the messages, for an implementation in another language or runtime.

## What a browser can't stop

[The design's threat model](https://github.com/comp-markdown/compmd/blob/main/docs/running-components-in-the-sandbox.md#threat-model) has the list: WebRTC, which no content security policy covers; styles, fonts and prefetches to the frames' own origin, which can carry a query string there; and a frame that spins, which Chrome stops but WebKit can't, since it runs these frames in the page's process.

## Tests

- **Unit tests** next to the code, in Node: the protocol's ends, its schema, the policies, the images the host's page gives a page frame, the highlighter (every language's grammar loads and draws with the JavaScript engine), compiling, the components a frame loads, a component's imports of library packs, `host` across a port and in the host's page, alike, a trusted use's own `host`, the observer, the reports a parent takes and the bound on what it keeps.
- **[`test/`](https://github.com/comp-markdown/compmd/tree/main/npm-packages/sandbox/test)**, in Chrome and WebKit, with the frame documents served from a server of their own and probes that record every request: what a strict frame can't reach (T1 to T5), a permissive frame's origins and what it can't nest (T1, T6), a frame that ignores all but its parent (T7), built modules and their hashes (T8), built modules the host's page holds, a pack's source compiled ahead (JSX, and Svelte with its styles), the bundle under the adapter's origin, the hosting check on a host that keeps the contract and on hosts that each break one rule, library packs (one instance per version in a frame), a frame that hangs (T9, Chrome), one document's frames apart from another's (T4), both page modes, a host's page that is itself in a sandboxed frame, a document's images in both modes, where the page came from in both modes (boxes, `reveal`, clicks only once asked), code blocks highlighted in both modes, light and dark, a code renderer's fallback among them, and the observer: the whole tree in both modes, a forged report (O6), an unasked one (O4, O7), a flood (O2), and the same messages with and without it (O3).

## Stable surface

What this package keeps from one minor version to the next ([compatibility](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)): the entry points below, and the functions and types each exports, as its type declarations list them. Anything else, its files outside `exports` included, is internal.

- `@compmd/sandbox`: what a host's page uses: `createSandbox` and its views, `HostRuntime`, `loadData` and the image gate.
- `@compmd/sandbox/protocol`: the frame protocol alone, with no DOM: its messages and each end's rules over a port.
- `@compmd/sandbox/build`: building the frame documents and the libraries they offer, at build time in Node (`buildFrames`, `buildLibraries`).
- `@compmd/sandbox/check`: the hosting check every host runs, `runCheck`.
- `@compmd/sandbox/grammar`: CompMD's TextMate grammar and GitHub's themes, for a host's own Shiki.
- `@compmd/sandbox/protocol.schema.json`: a JSON Schema of the protocol's messages, for an implementation in another language or runtime.
