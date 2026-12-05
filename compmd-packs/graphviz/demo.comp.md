---
md:
  import:
    - from: "@comp-markdown/graphviz@0"
      names: [graphviz]
---

Each example of `graphviz` shows its source, then what it draws.

# A graph with a direction

A `dot` code block draws its code; `alt` is what a screen reader reads, and what shows where it can't draw.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/graphviz@0"
      names: [graphviz]
---

```dot {alt="Draft, then review, then published"}
digraph {
  rankdir=LR
  Draft -> Review -> Published
  Review -> Draft [label="changes"]
}
```
````

# A graph without one

`engine` is Graphviz's layout: `neato` places a graph with no direction.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/graphviz@0"
      names: [graphviz]
---

```dot {engine=neato alt="The harbour, the market and the ferry, each linked to the others"}
graph {
  Harbour -- Market -- Ferry -- Harbour
}
```
````

# A graph from the document's data

As a leaf, its `code` computed.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/graphviz@0"
      names: [graphviz]
steps: [Draft, Review, Published]
---

:: graphviz[The steps: draft, review, published] {code=("digraph { " + md.doc.steps.join(" -> ") + " }")}
````

# Its own colours

A graph's own attributes win over the page's colours.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/graphviz@0"
      names: [graphviz]
---

```dot {alt="Idea, then plan, in colour"}
digraph {
  rankdir=LR
  node [style=filled fillcolor="#fde68a" color="#b45309" fontcolor="#1f2328"]
  Idea -> Plan
}
```
````

# A graph Graphviz can't read

Its code shows instead, and the host reports what Graphviz found.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/graphviz@0"
      names: [graphviz]
---

```dot {alt="A graph with a mistake"}
digraph { A -> }
```
````
