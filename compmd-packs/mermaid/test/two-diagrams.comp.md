---
md:
  import:
    - from: "@comp-markdown/mermaid@0"
      names: [mermaid]
---

# Release notes

Each change goes through review before it is published.

```mermaid {alt="Draft, then review, then published"}
graph LR
  Draft --> Review --> Published
```

A reader's request, and the answer.

```mermaid {alt="The reader asks the host for a page, and the host answers"}
sequenceDiagram
  Reader->>Host: Open the page
  Host-->>Reader: The page
```
