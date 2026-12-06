---
md:
  import:
    - from: "@acme/diagrams"
      names: [mermaid]
---

```compmd component=harbour-map {controls}
---
The harbour, every mooring numbered.
```

```mermaid {alt="A, then B"}
graph LR; A --> B
```

```mermaid {controls=false alt="A, then B"}
graph LR; A --> B
```

```mermaid {controls=expand alt="A, then B"}
graph LR; A --> B
```

::: box {controls="expand zoom" zoom=fit}
A wide table.
::: /box

:: harbour-map[The harbour map]

:: harbour-map[The harbour map] {controls=false}

A line with :harbour-map[the map] in it.
