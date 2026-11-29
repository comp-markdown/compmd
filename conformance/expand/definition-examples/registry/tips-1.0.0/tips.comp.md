---
md:
  export:
    pack: "@acme/tips"
    version: "1.0.0"
    names: [tip]
---

```compmd component=tip
examples:
  - |
    :: tip[Bring a coat] {aside="Wind on the quay"}
params:
  aside: string?
---
**Tip:** {{md.fallback}}

:: note[{{aside}}]
```

```compmd component=note
---
*{{md.fallback}}*
```
