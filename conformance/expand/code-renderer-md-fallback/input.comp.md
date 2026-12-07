---
place: the quay
---

```compmd component=sketch
renders: sketch
---
![{{md.fallback}}](sketch.png)

{{md.fallback}}: **{{code}}**
```

`md.fallback` in a definition that renders code blocks is the block's `alt`, its interpolations filled in, else its code.

```sketch {alt="Boats at {{md.doc.place}}"}
boats
```

```sketch
gulls
```
