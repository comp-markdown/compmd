# A pack's module in parts

**Status: not going ahead (the maintainer, 2026-12-22, CMD-648):** the smaller change was chosen, a module downloaded once per page in Chromium ([Performance](performance.md), decision 4). Kept for its trial. How a large module, Mermaid first, loads only what a drawing needs, in every host. It is the trial of option B that [Performance](performance.md), *Mermaid in parts*, asks for. Nothing is built.

**The result:** nine diagrams without ELK settle in 331 ms in WebKit, against 778 ms today, and in 348 ms in Chrome, against 338. A page with one flowchart needs 213 KB of Mermaid, gzipped, instead of 2233 KB.

## Decisions proposed

1. **A built module may be several files,** its parts, which import each other by relative path. The host's page gives each frame the files, and the frame joins them. This is option B; C, which would change the main spec, isn't needed.
2. **No loader library.** The page finds where each part's imports are, once. A frame writes the addresses of its own `blob:` files there, and a later `import()` becomes a call that loads that part when it runs. In the trial this was about 25 lines in the frame, instead of the 20 KB expected.
3. **The host's page fetches a part when a frame first needs it,** once per page, and checks it against its hash. A frame never runs a part that wasn't checked.
4. **`@compmd/pack` builds the parts and refuses what can't be joined:** parts that import each other in a circle, an `import()` whose path is computed, and `import.meta.url`. Modules shared by many parts go into one file.
5. **Every browser loads parts this way.** Modules of one file load as they do today.
6. **The strict frame's policy doesn't change.**

## Questions for the maintainer

- **Q1. May the registry spec change?** Section 2 says a built module SHOULD be one file. It would say that a module may have parts, what they may import, and that a host gives them to its frames checked. One file stays right for most packs.
- **Q2. How does the Mermaid pack ship it?** A host with today's sandbox can't join parts when it holds the pack as files, as for registry packs, so its readers would see the diagram's code.
  - **A new major version (recommended):** documents on `@2` keep working everywhere, and an author moves to `@3` once their host can load it.
  - **Both forms in one version:** nobody changes anything, but the pack about doubles in size, and a registry host downloads all of it.

## Terms

- **Part:** one file of a built module, other than the one its component names (the **entry**).
- **Given as files:** the host's page holds the module's text and passes it to the frame, which loads it from a `blob:` address of its own. Registry packs load so today.
- **By URL:** the frame loads the module from the host's server.

## What was tried

Nine frames sandboxed as strict frames are, under the strict policy, each drawing one diagram, all at once. Mermaid 13 was built by Vite from one entry: whole, in parts, and in parts with the modules that ten or more parts share in one file. Medians of five, after a first run to fill the cache, on a Linux desktop. All nine drew each time, with no policy violation, and the pictures of the whole file and of the parts in WebKit look the same.

| Settled, ms | Chrome: 9 | with ELK | 1 | WebKit: 9 | with ELK | 1 |
|---|---|---|---|---|---|---|
| One file by URL, as today | 338 | 380 | 153 | 778 | 779 | 85 |
| One file, given as a file | 410 | 466 | 161 | 910 | 943 | 145 |
| Parts given, 250 files | 400 | 476 | 94 | 466 | 550 | 86 |
| **Parts given, shared ones together, 189 files** | **348** | **426** | **84** | **331** | **457** | **74** |
| The same parts by URL, unchecked | 146 | 206 | 46 | 185 | 252 | 23 |

The second row is from an earlier run of the same script. Grouping what four parts share gave about the same as ten.

What one diagram loads of the grouped parts:

| | Files | Gzipped KB |
|---|---|---|
| Flowchart, sequence, state, Gantt, mindmap | 20 to 29 | 187 to 213 |
| Flowchart laid out with ELK | 31 | 682 |
| Flowchart with math | 30 | 899 |

**Mermaid's own published parts can't be used:** they compute addresses from `import.meta.url`, which fails in a `blob:` file. Our own build of its source modules has none of that, and no circle.

**Not tried:** the real sandbox and pack, so the demo's own time isn't known yet; fetching each part as it is needed and checking its hash, since the trial fetched all of them first, in about 35 ms from the same machine; memory; Safari, a Tauri app and Windows.

## Why not by URL

It is the fastest, and WebKit's gain would be larger still. Two things stand against it:

- **The hash.** A frame checks the module it loads by URL (T8 of [running components](running-components-in-the-sandbox.md)), but a part imported later by that module would run unchecked, and a frame has no way to add hashes: the policy allows only the import map it names.
- **Registry packs without a server** have no URL to load from.

It can be added later for hosts that serve their own files, such as a desktop app, if a way to check the parts is found. The pack's files would be the same.

## Security

- **T8** stays covered: each part is checked by the page before a frame gets it, and registry packs' parts come from a package already checked.
- **What a frame may load** is fixed by the page: the parts of the packs whose components it shows. A name that isn't one of them is an error.
- **The joining changes text that was checked,** only at the places the page found. A mistake there breaks that pack's component, in its frame.
- **The call that loads a later part** is visible to other code in the same frame. Such code already shares everything in that frame, and the call gives it only packs' parts.

## Steps, once approved

1. The registry spec's section 2, with its changelog entry (Q1).
2. `@compmd/pack`: the build in parts, for a pack that asks for it, and its refusals.
3. `@compmd/sandbox`: the page's side and the frame's, tested in Chrome and WebKit: a part whose hash is wrong doesn't run, a name outside the pack doesn't load, and a part is fetched once for nine frames.
4. The bundle and the registry packages list a module's parts and their hashes.
5. The Mermaid pack in parts (Q2), its demo settled within 1000 ms in WebKit, and [Performance](performance.md)'s numbers recorded before and after, memory too.
6. The release tasks for what changed.
