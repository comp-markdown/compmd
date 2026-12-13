---
md:
  import:
    - from: "@acme/diagrams@1"
      names: [mermaid]
steps: [Draft, Review, Published]
---

```mermaid {theme=dark alt="Draft, then review, then published"}
graph LR; Draft --> Review --> Published
```

:: mermaid[Our process: draft, review, published] {code=("graph LR; " + md.doc.steps.join(" --> "))}
