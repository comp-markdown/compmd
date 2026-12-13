# @comp-markdown/graphviz

A [CompMD](https://compmd.dev/) pack that draws [Graphviz](https://graphviz.org/) graphs in any document that imports it, with no support from the host: ` ```dot ` blocks, and graphs computed from the document's data. It bundles Graphviz 16.1.0, compiled to WebAssembly by [`@viz-js/viz`](https://github.com/mdaines/viz-js) 3.31.0, as one module, which runs in the host's strict sandbox.

## Use it in a document

````md
---
md:
  import:
    - from: "@comp-markdown/graphviz@1"
      names: [graphviz]
steps: [Draft, Review, Published]
---

```dot {alt="Draft, then review, then published"}
digraph {
  rankdir=LR
  Draft -> Review -> Published
}
```

:: graphviz[The steps: draft, review, published] {code=("digraph { " + md.doc.steps.join(" -> ") + " }")}
````

- **A block** of ` ```dot `, ` ```gv ` or ` ```graphviz ` is drawn; its `alt` is the drawing's text alternative. A reader without the pack sees the code.
- **A leaf** takes the graph's source as its `code` param, for a graph made from data or inputs: a code block is never interpolated.
- **`engine`**: Graphviz's layout, `dot` (the default) for a graph with a direction; `neato`, `fdp`, `sfdp`, `circo`, `twopi`, `osage` and `patchwork` as Graphviz has them: ```` ```dot {engine=neato} ````.
- **Colours and font** follow the page: lines and labels in the page's text colour, on no background, in light and dark, and labels in the box's font. A graph's own attributes (`color`, `fontcolor`, `bgcolor`, `fontname`) win over them.
- **Its size** is the one Graphviz lays it out at, so the labels of every graph are one size: a small graph stays small in a wide box, and a graph wider than its column keeps its size, the box scrolling it, so its labels stay readable; in a box the author sized (`width`, `height`), it shrinks to fit the box.
- **A graph Graphviz can't read** shows its code, and the host reports what Graphviz found as W118 (an editor shows it on the block); the graph draws again once the code is fixed.

The pack ships DOT's grammars, so an editor or a highlighter that reads a pack's content languages (`compmd.languages` in `package.json`) colours a ```` ```dot ```` block as DOT: a TextMate grammar (`grammars/dot.tmLanguage.json`) for VS Code and Shiki, and a tree-sitter grammar (`grammars/tree-sitter-dot.wasm`) for Neovim, Helix and Zed. They also name the language as editors know it: `gv` and `graphviz`, and the files `.dot` and `.gv`.

## Size

`dist/graphviz.js` is 1.36 MB minified (measured 2026-12-05): Graphviz's WebAssembly, inlined, with its JavaScript, in one file, so a host can load it by URL or as text. A host fetches it once per version, and only for documents that import it. `@compmd/registry`'s default size cap is 10 MB.

## Licences

The pack is Apache 2.0. `dist/LICENSES.md` lists what its module bundles from npm: `@viz-js/viz` (MIT). That module holds two programs compiled to WebAssembly: Graphviz, under the Eclipse Public License 2.0, and Expat, under the MIT License. `THIRD-PARTY-NOTICES.md` says where each comes from and where Graphviz's source is, with their licences in `LICENSE-graphviz.txt` and `LICENSE-expat.txt`. Its grammars are MIT: `grammars/THIRD-PARTY-NOTICES.md` says where each comes from, with its licence.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/graphviz dev     # the test page, demo.comp.md in host mode, each graph in a strict frame, with a light and dark switch
pnpm --dir compmd-packs/graphviz test    # the build, the component in happy-dom, and the test page in Chrome and WebKit
pnpm --dir compmd-packs/graphviz lint    # the type check
```

The build, its checks and the test page are [`@compmd/pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/pack/README.md)'s, as for any pack: the pack holds its component (`src/graphviz.ts`, on `draw`), its signature, `demo.comp.md` and its tests. Its browser test (`test/`) checks that WebAssembly runs in the strict sandbox's frames.

## Releases

The pack has its own version, for its component's params and forms; a new Graphviz is a new version of the pack. `cargo make release-packs` tags it `graphviz-v<version>` and publishes it from CI (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/graphviz@1`.
- **0.1.0:** the first version, with DOT's grammars for editors and highlighters, a TextMate and a tree-sitter one, in `compmd.languages`.
