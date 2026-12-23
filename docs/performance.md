# Performance: what a page costs, and what to improve

**Status: approved (2026-12-22, CMD-615, CR-583).** What a CompMD page downloads, how long it takes and how much memory it uses, measured; the numbers to hold it to; and the changes worth making, ranked by what they gain. The tasks at the end are created once the maintainer agrees them.

## Decisions

1. **Six numbers are kept**, each with a target (*The numbers*, below). A target checks a design; it doesn't trim one already approved.
2. **Sizes are checked by `cargo make ci`, times are not.** A file's size is the same on every machine, so a build over its size fails. Times stay local, as [CI](ci.md), decision 8, says.
3. **The processor's WebAssembly loses its function names** in the published build: 136 KB less gzipped, for nothing a reader sees. The API, the diagnostics and the errors it throws stay the same. Only a crash inside the processor (a panic) reads differently: its stack trace has numbers in place of names. So **the package also ships the file with its names, and an app chooses it** when it starts the processor, for its development build or while it looks into a crash: `init({ module_or_path: url })` takes it today. A page downloads only the one it chose; the npm package grows by about 1.4 MB compressed.
4. **In Chromium, a pack's module is downloaded once per page**: the host's page fetches it, checks its hash and gives the frames the file, as it does for registry packs. Elsewhere the frames keep loading it by URL, which WebKit caches already and which is faster there. **Built 2026-12-22** in `@compmd/sandbox`, for uses in frames of their own (host mode): a page that can't fetch the file, as one whose policy doesn't allow it, leaves the frames to load it by URL. The policy `cspFor` gives allows it, to fetch and never to run ([hosting](hosting.md), decision 10; the maintainer, 2026-12-23). With it, **in every browser a use's frame gets the code of the components its use holds, and no other**: until then each frame loaded every pack of the document, a calendar's Mermaid's too.
5. **A block that a component draws isn't highlighted** unless its drawing fails.
6. **Rejected: `wasm-opt`.** It makes the file 6% smaller, and no smaller once compressed.

**Not going ahead** (the maintainer, 2026-12-22): Mermaid in parts (below; [its design and trial](modules-in-parts.md)), for decision 4 alone, the smaller change.

## Terms

- **First visit**: a page opened with nothing cached. **Later visit**: the same page opened again in the same browser.
- **Settled**: everything on the page is drawn (`view.settled()`).
- **Host mode, frame mode**: each use of a pack in a frame of its own, or the whole document in one frame ([running components](running-components-in-the-sandbox.md), decision 4).

## The numbers

| | What | Now: Chrome / WebKit | Target | Measured by |
|---|---|---|---|---|
| 1 | The processor's WebAssembly, gzipped | 1393 KB | 1024 KB, the bench's budget today | the build, in `ci` |
| 2 | A plain document, first visit, downloaded | 1456 KB | 1100 KB | the load script |
| 3 | Nine Mermaid diagrams, first visit, downloaded | 20,492 / 3849 KB | 4100 KB: each pack's file once | the load script |
| 4 | Nine Mermaid diagrams, later visit, downloaded | 18,965 / 1394 KB | 500 KB | the load script |
| 5 | Mermaid's nine-diagram demo, settled | 568 / 2284 ms | 1000 ms; its limit today is 1500 | `cargo make pack-settle-times` |
| 6 | Nine Mermaid diagrams, memory over an empty page | 412 / 357 MB | none yet: recorded with each change | the load script |

Number 1 is over its budget and nothing said so: the bench that holds it isn't part of `ci`.

## What was measured

On a Linux desktop, idle, 2026-12-22, with a small host app built by `@compmd/vite` and served gzipped from the same machine, its files marked as never changing. Times are medians of five; memory is the browser processes' share over an empty page. Each cell is Chrome / WebKit.

| Document | Frames | First visit, ms | Later, ms | First, KB | Later, KB | Memory, MB |
|---|---|---|---|---|---|---|
| Plain | 0 | 111 / 125 | 67 / 106 | 1456 / 1456 | 0 / 1394 | 64 / 127 |
| Code blocks | 0 | 170 / 209 | 94 / 193 | 1538 / 1745 | 0 / 1394 | 89 / 201 |
| Math | 0 | 127 / 145 | 76 / 114 | 1516 / 1516 | 0 / 1394 | 64 / 123 |
| 1 diagram | 1 | 287 / 325 | 267 / 252 | 3634 / 3842 | 2107 / 1395 | 124 / 219 |
| 3 diagrams | 3 | 343 / 531 | 312 / 451 | 7849 / 3844 | 6322 / 1394 | 200 / 266 |
| 9 diagrams | 9 | 522 / 1096 | 462 / 1058 | 20,492 / 3849 | 18,965 / 1394 | 412 / 357 |
| 9 diagrams, frame mode | 1 | 253 / 327 | 224 / 259 | 3634 / 3842 | 2107 / 1395 | 126 / 251 |

The *Later* column of the code, math, 3-diagram and frame-mode rows is a reload; the others open the page again from an empty one. Both gave the same downloads where both were run.

A server on the same machine hides what downloads cost. At 10 Mbit/s with 40 ms before each answer (one run each):

| Document | First visit, s | Later, s |
|---|---|---|
| Plain | 1.6 / 1.4 | 0.1 / 1.3 |
| 1 diagram | 3.7 / 3.7 | 2.1 / 1.5 |
| 9 diagrams | 17.4 / 4.4 | 15.9 / 2.3 |
| 9 diagrams, the module as one shared file | 4.2 / 4.8 | 1.0 / 2.5 |

**Not measured:** macOS, Windows, phones, Firefox, and packs other than Mermaid in this app.

**The processor's WebAssembly**, 4421 KB, 1393 KB gzipped:

| Part | KB | Gzipped |
|---|---|---|
| Code | 1959 | 761 |
| Data: the locales', the time zones' (about 207 KB) and the rest | 1429 | 488 |
| Function names | 1022 | 136 |

Of the code, 35% is CompMD's own, 25% Rust's `core` and `alloc`, 7% the Markdown parser and 7% the regex engine. No one part stands out to remove.

**What is lazy already:** Shiki's grammars and engines, Temml, the compilers and the runtimes load when a document first needs them. Processing takes about 7 ms in Chrome and 14 ms in WebKit, and starting the WebAssembly 20 and 50 ms: neither is worth work now.

## The candidates, by what they gain

### 1. One download of a pack's module (Chromium)

Chrome keeps nothing a strict frame loads ([packs from a registry](packs-from-a-registry.md), R2), so nine diagrams download Mermaid nine times, on every visit. The sandbox can already take a module as a file (`modules` giving `{ code }`), which registry packs use. Tried here for an installed pack, five runs each:

| 9 diagrams | First, KB | Later, KB | First, ms | Memory, MB |
|---|---|---|---|---|
| Chrome, by URL | 20,492 | 18,965 | 522 | 412 |
| Chrome, one file | 4046 | 464 | 593 | 470 |
| WebKit, by URL | 3849 | 1394 | 1096 | 357 |
| WebKit, one file | 3849 | 1395 | 1241 | 544 |

In Chrome it costs 70 ms and 58 MB on a fast connection, and saves 13 s at 10 Mbit/s. In WebKit it costs time and memory and saves nothing, hence decision 4. The 464 KB left is mostly the frames' own `runtime.js`, 50 KB for each frame.

**These numbers are the trial's, from before it was built.** The finished code wasn't measured (the maintainer, 2026-12-23); its tests count the downloads, one for a page's diagrams in Chrome.

### 2. Mermaid in parts

Each frame parses and runs all of Mermaid, 6.1 MB, to draw one diagram. In WebKit the frames take turns on one thread, so the demo's nine take over 2 s. This is what timed out on CI (CMD-814), whose test now reads a page of four diagrams in WebKit.

Mermaid also publishes itself in parts. One diagram in an empty page, median of three:

| | Downloaded | Files | Chrome | WebKit |
|---|---|---|---|---|
| Our file, loaded and not yet drawing | 2056 KB | 1 | 115 ms | 129 ms |
| Mermaid's parts, loaded and drawn | 154 to 180 KB | 11 to 22 | 30 to 36 ms | 34 to 45 ms |

Flowchart, sequence, state, Gantt and mindmap were tried, without the pack's own settings; math and the ELK layout load more.

**The difficulty:** parts import each other by relative path. A module given as a file has no path to resolve them from, so parts don't work with candidate 1, nor in a host that fetches packs from the registry, where the diagram would show its fallback (W121). The registry spec says a module SHOULD be one file for this reason. The ways through:

| | A. Parts by URL | B. Parts given as files | C. One file per kind of diagram |
|---|---|---|---|
| How | frames load the parts from the host's origin, each checked by its hash | the host's page gives the frame the pack's files, and a loader in the frame joins them ([R7](packs-from-a-registry.md#r7-one-file-per-module-and-what-chunks-would-need), K2) | the pack ships a whole file for each kind; the frame is given the one its diagram needs |
| Registry packs without a server | fallback only | work | work |
| Chrome's downloads, 9 diagrams | about 1.6 MB, every visit | each part once | each kind once |
| Needs | the hashes of a module's parts in the bundle | a loader of about 20 KB in each frame, and a spike | a way for a pack to choose a file from a block's text: **a spec change** |

**Recommended: a spike of B first**, since it keeps every host working and joins with candidate 1. If the loader costs more than it saves, C. A alone would break Mermaid for registry hosts, so it isn't proposed. This is CMD-648's work.

### 3. The WebAssembly again on every visit (WebKit)

WebKit downloads the processor again on each visit, 1394 KB, though it is served as never changing, and caches every script beside it, Mermaid's 2 MB too. At 10 Mbit/s that is 1.2 s of a plain page's 1.3 s. **The cause isn't known.** It was seen in Playwright's WebKit on Linux only, so the task first checks Safari and a Tauri app; an app that serves its files from itself loses little.

### 4. A smaller processor

Without names it is 1257 KB gzipped, still 233 KB over. The locale data is the part left that a reader doesn't use: CMD-1 measures an English-only build and brings its options. Part of the data can't go, so the target may need both CMD-1 and a look at what grew since the 808 KB its README still says.

### 5. No highlighting under a drawing

A diagram's source is highlighted while its frame loads, then the drawing replaces it. A page whose only code blocks are diagrams loads Shiki for that: about 65 KB in Chrome, 270 KB in WebKit. The page isn't settled until it is done, either.

## Tasks

**Check the sizes in `ci`** (P1, first: it holds the rest)
- [ ] The processor's and the component reader's gzipped sizes checked against a budget after `cargo make wasm`
- [ ] The budget starts at today's size, and is lowered by each task that earns it, to 1024 KB
- [ ] `ci.md`, decision 8, says sizes are checked and times aren't
- [ ] The sizes in `npm-packages/wasm/README.md` corrected

**A load script in `tools/`** (P1)
- [ ] The measurements above by one command: downloads, times and memory, first and later visits, Chrome and WebKit, with an optional connection speed
- [ ] A small pack besides Mermaid among its documents
- [ ] Its numbers recorded here before and after each task below

**Strip the function names** (P1)
- [ ] The published WebAssembly without its `name` section, the component reader's too (16 KB gzipped)
- [ ] The same files with their names, shipped beside them as exports of their own, from the same build
- [ ] The README says how an app chooses them, in development only or always, with `@compmd/vite` too
- [ ] Tested: both files give the same result for a document, and a page that chose one never downloads the other

**CMD-835: one download of a pack's module in Chromium** (P1), built, accepted in CR-589 (2026-12-23)
- [x] The sandbox fetches an installed pack's module once, checked by its hash, and gives it to each frame
- [x] Chromium only, told as the highlighter tells it
- [x] A module that fails its hash runs nowhere, tested in Chrome and WebKit
- [x] *Running components*, decision 7, revised
- [x] `cspFor` lets the host's page fetch from `packs/`

**CMD-648: Mermaid in parts**, not going ahead (2026-12-22)

**Why WebKit downloads the WebAssembly again** (P2)
- [ ] Seen or not in Safari and in a Tauri app
- [ ] The cause named, then a fix proposed

**No highlighting under a drawing** (P2)
- [ ] A drawn block's source is highlighted only when its fallback stays, or with `render=both`
- [ ] A page of diagrams alone never loads Shiki, tested

**CMD-1: only the locale data a reader needs** (P2, raised from P3)
- [ ] The English-only measurement (its tool needs the maintainer's go to install)
- [ ] What else grew since 808 KB
- [ ] The options brought to the maintainer
