---
md:
  import:
    - from: "@acme/charts@1"
      names: [chart]
---

`@acme/charts` names two library packs in `peerDependencies`: `@kit/three`, written for version 2.0 of the spec, a major version the processor doesn't implement, so it is a library the processor doesn't have (W121); and `@kit/plot`, written for version 1.9, a later minor version (W110). Both are on the pack's import, which is kept: `chart`, which uses neither, renders.

:: chart[Chart]
