---
md:
  import:
    - from: "@comp-markdown/mermaid@2"
      names: [mermaid]
steps: [Draft, Review, Published]
---

# The road to publishing

What `page.test.ts` reads, and no more: each diagram loads all of Mermaid in a frame of its own, one after another in WebKit.

:: mermaid[The steps: draft, review, published] {code=("graph TD; " + md.doc.steps.join(" --> "))}

Laid out with ELK, and wider than its column.

```mermaid {alt="A newsletter's long road, from an idea to the archive, in eleven steps"}
---
config:
  layout: elk
---
graph LR
  Idea --> Outline --> Draft --> Edit --> Check["Fact check"] --> Copy["Copy edit"] --> Layout --> Proof --> Schedule --> Send --> Archive
```

In a box smaller than the diagram.

```mermaid {height=3rem alt="Draft, then review, then published, in a short box"}
graph LR
  Draft --> Review --> Published
```

With a mistake.

```mermaid {alt="A diagram with a mistake"}
graph LR
  A -->
```
