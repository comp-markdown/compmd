---
md:
  import:
    - from: ./dist/charton.js
      names: [charton]
  export:
    pack: "@spike/charton-chart"
    version: "0.1.0"
    names: [charton]
---

# @spike/charton-chart

`charton` draws every ` ```charton ` block of a document that imports it: charton 0.9.3's JSON spec, a subset of
Vega-Lite, drawn as SVG by charton compiled to WebAssembly. CMD-664's spike (docs/chart-library.md), not a pack to
release. A reader without it sees the spec.

```compmd component=charton signature {height=18rem}
doc: |
  Draws every ` ```charton ` block, charton's JSON spec with its data in `data.values`, at its box's size; a reader
  without it sees the spec.
renders: [charton]
params: {}
examples:
  - |
    ```charton {alt="Books read by month"}
    {"data": {"values": [{"month": "Jan", "books": 3}, {"month": "Feb", "books": 5}]}, "mark": "bar", "encoding": {"x": {"field": "month"}, "y": {"field": "books"}}}
    ```
```
