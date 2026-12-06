---
releases:
  - { version: "1.2", stable: true }
  - { version: "1.3", stable: false }
  - { version: "2.0", stable: true }
club: { name: Harbour Rowing Club, founded: 1921 }
---

```compmd component=count
params:
  data: json
---
:value[]{of=(string(size(data)))}
```

:: count[] {data=(md.doc.releases)}

:: count[] {data=(md.doc.club)}

:: count[] {data="three"}
