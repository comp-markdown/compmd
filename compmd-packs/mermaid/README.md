# @comp-markdown/mermaid

A [CompMD](https://compmd.dev/) pack that draws [Mermaid](https://mermaid.js.org/) diagrams in any document that imports it, with no support from the host: ` ```mermaid ` blocks, and diagrams computed from the document's data. It bundles Mermaid 13.0.0 with every first-party plugin and layout (`@mermaid-js/mermaid-max`: ELK, the hand-drawn look, math, icons, the tidy-tree and grid layouts) as one module, which runs in the host's strict sandbox. The design is [docs/mermaid-pack.md](https://github.com/comp-markdown/compmd/blob/main/docs/mermaid-pack.md).

## Use it in a document

````md
---
md:
  import:
    - from: "@comp-markdown/mermaid@2"
      names: [mermaid]
steps: [Draft, Review, Published]
---

```mermaid {alt="Draft, then review, then published"}
graph LR
  Draft --> Review --> Published
```

:: mermaid[The steps: draft, review, published] {code=("graph TD; " + md.doc.steps.join(" --> "))}
````

- **A block** of ` ```mermaid ` or ` ```mmd ` is drawn; its `alt` is the drawing's text alternative. A reader without the pack, and GitHub, see the code (GitHub draws it too).
- **A leaf** takes the diagram's source as its `code` param, for a diagram made from data or inputs: a code block is never interpolated.
- **`theme`**: `auto` (the default) follows the page: Mermaid's dark theme on a dark page, its default theme on a light one. `default`, `dark`, `neutral` and `forest` are Mermaid's themes, as given: ```` ```mermaid {theme=forest} ````.
- **A diagram Mermaid can't read** shows its code, and the host reports what Mermaid found as W118 (an editor shows it on the block); the diagram draws again once the code is fixed.

## In editors

The pack ships Mermaid's grammars, so an editor or a highlighter that reads a pack's content languages (`compmd.languages` in `package.json`) colours a ```` ```mermaid ```` block as Mermaid: a TextMate grammar (`grammars/mermaid.tmLanguage.json`) for VS Code and Shiki, and a tree-sitter grammar (`grammars/tree-sitter-mermaid.wasm`) for Neovim, Helix and Zed. They also name the language as editors know it: `mmd`, and the files `.mmd` and `.mermaid`.

## Size

`dist/mermaid.js` is 6.1 MB minified; the published package is 2.2 MB gzipped (measured 2026-12-17): all of Mermaid's diagram types, with every first-party plugin and layout engine, ELK among them, in one file (Mermaid 13 alone, without its plugins, is 2.6 MB), so a host can load it by URL or as text. A host fetches it once per version, and only for documents that import it. `@compmd/registry`'s default size cap is 10 MB.

## Licences

The pack is Apache 2.0. `dist/LICENSES.md` lists what its module bundles, each with its licence: Mermaid (MIT) and the libraries it uses. Its grammars are MIT, unmodified: `grammars/THIRD-PARTY-NOTICES.md` says where each comes from, with its licence.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/mermaid dev     # the test page, demo.comp.md in host mode, each diagram in a strict frame, with a light and dark switch
pnpm --dir compmd-packs/mermaid test    # the build, the component in happy-dom, the test page in Chrome and WebKit, and the pack from a local registry
pnpm --dir compmd-packs/mermaid lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its component (`src/mermaid.ts`, on `draw`), its signature, `demo.comp.md` and its tests. Its browser tests (`test/`) are this repository's checks of the sandbox and the registry with a real library; a pack's own tests are the unit tests.

## Releases

The pack has its own version, for its component's params and forms; a new Mermaid is a new version of the pack. A tag `mermaid-v<version>` publishes it from CI (`RELEASING.md`).

- **2.0.0:** Mermaid 13.0.0, with its first-party plugins and layouts (`@mermaid-js/mermaid-max`), so ELK, the hand-drawn look, math and icons draw as with 12. Mermaid 13 redraws every diagram: new geometry, and new `default` and `dark` themes (12's are Mermaid's `classic` and `classic-dark` now); a tag a label doesn't draw, such as `<span>`, shows as text instead of being dropped. The component's params and forms are the same. Documents import it as `@comp-markdown/mermaid@2`.
- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/mermaid@1`.
- **0.4.1:** `keywords` in its signature (diagram, flowchart, design, …), which a list of components searches. Nothing else changed.
- **0.4.0:** Mermaid's grammars for editors and highlighters, a TextMate and a tree-sitter one, in `compmd.languages`. Nothing else changed.
- **0.3.0:** for sites, editors and the pack index that show packs: its `compmd` object names its category, its demo and its picture, and it publishes them, with the files its demo reads. Licensed under the Apache License 2.0 from this version (MIT before). Nothing else changed.
- **0.2.0:** documented in its signature: a `doc` on each component, param and slot, and examples, which an editor's hover, completion and signature help show, and a pack's build checks.
- **0.1.3:** a diagram's labels are in its box's type, its font and size (`font-family`, `font-size`), which Mermaid measures them in.
- **0.1.2:** the same as 0.1.1; its homepage and links name the website's new address, [compmd.dev](https://compmd.dev/).
- **0.1.1:** the same as 0.1.0; the first version the release workflow publishes, which proves its trusted publishing.
- **0.1.0:** the first version, published by hand.
