---
md:
  import:
    - from: "@comp-markdown/graphviz@0"
      names: [graphviz]
---

Each example of `graphviz` shows its source, then what it draws.

# A system, in clusters

A `dot` code block draws its code; `alt` is what a screen reader reads, and what shows where it can't draw. A `subgraph cluster_…` draws a frame around its nodes.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/graphviz@0"
      names: [graphviz]
---

```dot {alt="A newsletter's pipeline: a draft is stored, reviewed, sent back with changes or published to the site and the mailing list"}
digraph {
  rankdir=LR
  node [shape=box style=rounded]
  subgraph cluster_writing {
    label="Writing"
    Draft
    Drafts [shape=cylinder]
  }
  subgraph cluster_review {
    label="Review"
    Review
  }
  subgraph cluster_publishing {
    label="Publishing"
    Site
    List [label="Mailing list"]
    Archive [shape=cylinder]
  }
  Draft -> Drafts -> Review
  Review -> Draft [style=dashed label="changes" constraint=false]
  Review -> Site -> Archive
  Review -> List
}
```
````

# A state machine

Each state a circle, the last one doubled, each change of state labelled with what causes it.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/graphviz@0"
      names: [graphviz]
---

```dot {alt="A post's states: draft, in review, scheduled and published; changes send it back to draft"}
digraph {
  rankdir=LR
  node [shape=circle fixedsize=true width=1.1]
  start [shape=point width=0.15]
  Published [shape=doublecircle]
  start -> Draft
  Draft -> "In review" [label="submit"]
  "In review" -> Draft [label="changes"]
  "In review" -> Scheduled [label="approve"]
  Scheduled -> Published [label="at 9:00"]
}
```
````

# Records

A `record` node is a row of fields, and an edge can start or end at one of them.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/graphviz@0"
      names: [graphviz]
---

```dot {alt="A post and its author: the post's author field points to the author's id"}
digraph {
  rankdir=LR
  node [shape=record]
  post [label="{post|<id> id|title|<author> author|published}"]
  author [label="{author|<id> id|name|email}"]
  post:author -> author:id
}
```
````

# A graph without a direction

`engine` is Graphviz's layout: `neato` places a graph with no direction, each line about as long as its `len`.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/graphviz@0"
      names: [graphviz]
---

```dot {engine=neato alt="The ferry routes between the harbour, the island and the two villages, with how long each takes"}
graph {
  node [shape=box style=rounded]
  edge [len=1.8]
  Harbour -- Island [label="25 min"]
  Harbour -- "North village" [label="40 min"]
  Island -- "North village" [label="15 min"]
  Island -- "South village" [label="20 min"]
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

:: graphviz[The steps: draft, review, published] {code=("digraph { rankdir=LR; " + md.doc.steps.join(" -> ") + " }")}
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
