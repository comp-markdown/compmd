# The Graphviz pack's notices

The pack's module (`dist/graphviz.js`) bundles [`@viz-js/viz`](https://github.com/mdaines/viz-js) 3.31.0, which
holds two programs compiled to WebAssembly. `dist/LICENSES.md` lists `@viz-js/viz` itself (MIT); the two programs
are below. Neither is modified by this pack.

## Graphviz

[Graphviz](https://graphviz.org/) 16.1.0, as `@viz-js/viz` 3.31.0 builds it, is distributed in compiled form under
the Eclipse Public License 2.0; its text is `LICENSE-graphviz.txt`. Its source code is available from
[gitlab.com/graphviz/graphviz](https://gitlab.com/graphviz/graphviz/-/tree/16.1.0), at the tag `16.1.0`, and how
`@viz-js/viz` builds it from [github.com/mdaines/viz-js](https://github.com/mdaines/viz-js/tree/release-viz-3.31.0).

Graphviz's contributors provide it "as is", without warranty of any kind, and disclaim liability for damages, as
sections 5 and 6 of the licence say. Those disclaimers are theirs, on Graphviz; this pack's own terms (Apache 2.0) do
not change Graphviz's licence.

## Expat

[Expat](https://libexpat.github.io/) 2.10.0, the XML parser Graphviz uses, under the MIT License; its text is
`LICENSE-expat.txt`.
