---
md:
  import:
    - from: "@acme/charts@2"
      names: [legend]
    - from: "@acme/maps@1"
      names: [map]
---

`@acme/charts` is written for version 2.0 of the spec, a major version the processor doesn't implement, and `@acme/maps` names a version that isn't one, so neither can be loaded: F026 on each import. Their names are dropped, and their uses render fallbacks without F002.

:: legend[Legend]

:: map[Map]
