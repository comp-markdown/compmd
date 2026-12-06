---
md:
  import:
    - from: "@acme/diagrams"
      names: [mermaid]
---

```compmd component=harbour-map {controls=zoom}
---
The harbour, every mooring numbered.
```

```mermaid {zoom=fit alt="A, then B, fitted: a rendered block has the zoom control"}
graph LR; A --> B
```

```mermaid {controls=expand zoom=fit alt="A, then B, with expand alone"}
graph LR; A --> B
```

```mermaid {render=source zoom=fit}
graph LR; A --> B
```

::: box {zoom=fit}
A box with no controls.
::: /box

::: box {controls zoom=fit}
A box with both.
::: /box

:: harbour-map[The harbour map, whose fence gives the zoom control] {zoom=fit}

:: harbour-map[The harbour map, its controls turned off] {controls=false zoom=fit}

```compmd component=tide-note
---
High water at noon.
```

:: tide-note[High water at noon, in a box with no controls] {zoom=fit}

:: box[A box as a leaf, which holds no image] {zoom=fit}
