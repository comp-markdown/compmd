# The lini pack

**Status: proposed (2026-12-17), for the maintainer's review (CMD-665). Nothing is built until it is approved.** A pack, `@comp-markdown/lini`, that draws [lini](https://lini.rs) figures in any document that imports it, as `mermaid` and `graphviz` draw theirs, and as [mdbook-lini](https://crates.io/crates/mdbook-lini) draws them in mdBook. It is a code renderer like theirs ([the Mermaid pack](mermaid-pack.md)), written with `@compmd/create-pack`, and its WebAssembly runs in the strict frame as Graphviz's does ([WebAssembly in the frames](webassembly-in-the-frames.md)).

Everything below was read from lini's sources (the crate `lini` 1.2.0, `mdbook-lini` 0.5.7 and the npm package `lini-wasm` 1.1.1, MIT), not yet run: trying it in a page is the first step once the design is approved (*Gaps*, 1).

## Gaps, up front

1. **Not yet tried in a page.** Running the downloaded WebAssembly here was left for the maintainer's go. What a page must show before the pack is built: a figure drawn in a strict frame, its text fitting its boxes without lini's font (gap 3), its colours in light and dark, and its error on a broken figure.
2. **`lini-wasm` trails the crate:** 1.1.1 on npm, 1.2.0 on crates.io (2026-12-11). Decision 2 takes the npm build; a pack built from the crate with our own `wasm-bindgen` would be current, at the cost of a Rust build in a pack.
3. **The text is measured on Google Sans,** whose metrics lini compiles in (Latin and general punctuation only, U+0020 to U+017F and U+2000 to U+206F). A reader without Google Sans gets the fallback stack (`system-ui`, …), so a label can be wider than its box. mdbook-lini's README says the same. Whether `compile_static` (text outlined to paths) works in the WebAssembly build is unclear: that build leaves out the `font` feature, yet its README says it outlines.
4. **Young, one maintainer:** first release 2026-06-13, 1.0 on 2026-09-06, about 50 versions in six months, monthly since 1.0; one owner on crates.io and npm; about 2,700 downloads, 169 stars.
5. **No published tree-sitter grammar** (decision 7).

## Decisions

1. **`@comp-markdown/lini`, in `compmd-packs/lini/`,** a pack as `npm create @compmd/pack lini -- --renders lini` writes it, released with the other packs (`cargo make release-packs`, tag `lini-v<version>`), its own version from `0.1.0`.
2. **It bundles `lini-wasm`, pinned exactly,** as `graphviz` bundles `@viz-js/viz`: the author's own WebAssembly build (`wasm-bindgen`, `default-features = false, features = ["icons"]`), 2.0 MB, 713 KB gzipped (measured). Its bytes are inlined in `dist/lini.js` and given to `initSync`, since a strict frame can fetch nothing, its `.wasm` included; the glue's `init()` would fetch it from `import.meta.url`. One module, under `@compmd/registry`'s 10 MB cap; its size goes in the README. A new lini is a new version of the pack.
3. **One component, `lini`, in both forms** (spec §7.7):

   ````md
   ```compmd component=lini signature
   renders: lini
   ```
   ````

   A ` ```lini ` block, its text the `code` param, with `alt` as its text alternative; and `:: lini[…] {code=(…)}` for a figure computed from data. No params of its own yet: lini's themes and options come with a reader's need for them.
4. **lini draws, through `draw` from `@compmd/pack/component`:** `compile(code)` gives one SVG string, its `<style>` scoped to a class of its own (`lini-scope-…`), with `role="img"` and `aria-label` set to `fallback.text` on its drawing. Compiling is synchronous; `draw` still lets the latest update win.
5. **What the pack takes out of lini's SVG before it shows it,** since lini writes what a figure says:
   - **Links:** lini writes a node's `href` as `<a href>`, escaped as XML only, so `javascript:` passes. The pack keeps `https:`, `http:` and `mailto:` links, as the renderer does, and drops the rest's `href`.
   - **Images from the web:** `|image| src:` with an `http(s)` URL is written as given, and the strict frame's policy refuses it, which leaves a broken image. The pack gives `compile` no assets and leaves such images out; images in a lini figure are a later change, through the host's `fetch`, if readers ask for them.
   - **`:root`:** lini's style sets `color-scheme` and its `--lini-*` variables on `:root` as well as on its scope. In a frame `:root` is the frame's own document, so it harms nothing; the pack still removes `:root, ` from that rule, so the figure never sets its page's scheme in host mode.
6. **Light and dark follow the page.** lini's colours are `light-dark()` pairs that follow `color-scheme`, and its scope takes `data-theme="dark|light"` to force one. The pack sets `data-theme` from `context.scheme`, and again on its update (spec §7.4), as `mermaid` does with its theme. `light-dark()` is a recent CSS function: the browser tests check that Chrome and WebKit draw both schemes.
7. **Its grammars, in `compmd.languages`,** as `graphviz` ships DOT's: lini's tree-sitter grammar lives in its repository (`editors/zed/tree-sitter-lini`, MIT, "highlighting-oriented", unpublished, pinned by commit in lini's Zed extension), and its VS Code extension has a TextMate grammar. The pack builds `tree-sitter-lini.wasm` from a pinned commit and copies the TextMate grammar, with a `THIRD-PARTY-NOTICES.md` naming both. `grammars/compmd-grammars` doesn't take it: a pack's content language is the pack's (that's how a ```` ```dot ```` block is coloured today).
8. **When lini can't read the figure,** the component fails with lini's message and its line (`context.fail("lini couldn't read this figure: …")`): W118 in an editor, the code shown to the reader until it is fixed, as for `mermaid`.
9. **Licences:** lini and `lini-wasm` are MIT, Phosphor's icons (bundled in the `icons` feature) MIT; `dist/LICENSES.md` lists them, as for the other packs.

## Against `mermaid` and `graphviz`

| | lini | Mermaid | Graphviz |
|---|---|---|---|
| Draws | flowcharts, mind maps, org charts, tables, ER schemas, sequences, charts, pies, stacks, engineering drawings, floor plans, circuit schematics (its layouts: `flow grid sequence chart tree pie schematic stack`) | flowcharts, sequence, class, state, ER, Gantt, git graphs, and more | graphs, with eight layout engines |
| Styles | CSS-like blocks, 11 named hues, icons | themes, `classDef` | attributes |
| Module size | 2.0 MB of WebAssembly (713 KB gzipped), before its glue | 5.2 MB minified (1.5 MB gzipped) | 1.36 MB minified |
| Runs | WebAssembly, no network, no clock, no randomness (its output is tested deterministic) | JavaScript | WebAssembly |

lini covers drawings neither of the others does (schematics, floor plans, charts with figures beside them), with its own orthogonal routing; it has no class, state or Gantt diagrams that I found.

## Tests

As for `graphviz`: in Chrome and WebKit, the test page `compmd-pack dev` serves, each figure in a strict frame, in light and dark; a flowchart, a schematic, a chart, a leaf computed from data, a broken figure (its code and W118), a `javascript:` link (no `href`) and a remote image (left out). Unit tests (`mountForTest`): the scheme, the links, the images and `:root` taken out, and the failure. The build: one file under the cap, `dist/LICENSES.md`.

## Not in this change

- Images in a figure (decision 5), and lini's themes as a param.
- A ```` ```lini ```` block in GitHub shows as code: GitHub doesn't draw lini.
