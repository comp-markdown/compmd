---
md:
  import:
    - from: ./dist/__component__.js
      names: [__component__]
  export:
    pack: "__pack__"
    version: "0.1.0"
    names: [__component__]
---

# __pack__

`__component__`, a leaf: `:: __component__[What a reader without it sees] {value="Hello"}`.

It is 12rem wide unless a use says otherwise (`width`, `height`, `aspect-ratio`), and `object-fit` and `object-position` say how it sits in a box of another shape.

```compmd component=__component__ signature {width=12rem max-width=100%}
doc: |
  What `__component__` shows, and when to use it: an editor shows this beside each use.
params:
  value:
    type: string
    doc: What it shows.
examples:
  - |
    :: __component__[What a reader without it sees] {value="Hello"}
```
