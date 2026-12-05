---
md:
  import:
    - from: ./dist/graphviz.js
      names: [graphviz]
  export:
    pack: "@comp-markdown/graphviz"
    version: "0.1.0"
    names: [graphviz]
---

# @comp-markdown/graphviz

`graphviz` draws every ` ```dot ` (or ` ```gv `, ` ```graphviz `) block of a document that imports it, with Graphviz 16.1.0 compiled to WebAssembly; a reader without it sees the code. Written as a leaf, its `code` is a param, for a graph made from data: `:: graphviz[Our process] {code=("digraph { " + md.doc.steps.join(" -> ") + " }")}`.

Its lines and labels take the page's colour, on no background, and its labels the box's font, unless the graph sets its own. `engine` is Graphviz's layout: `dot` by default, for graphs with a direction. A block Graphviz can't read shows its code, and the host reports what Graphviz found.

```compmd component=graphviz signature
doc: |
  Draws every ` ```dot `, ` ```gv ` or ` ```graphviz ` block of the document with Graphviz; a reader without it sees
  the code. Written as a leaf, its `code` is a param, for a graph made from data.
renders: [dot, gv, graphviz]
params:
  engine:
    type: dot | neato | fdp | sfdp | circo | twopi | osage | patchwork
    default: dot
    doc: Graphviz's layout engine; `dot` for a graph with a direction, `neato` or `fdp` for one without, `circo` in a circle, `twopi` radially.
examples:
  - |
    ```dot {alt="A post goes from draft to review to published"}
    digraph { Draft -> Review -> Published }
    ```
```
