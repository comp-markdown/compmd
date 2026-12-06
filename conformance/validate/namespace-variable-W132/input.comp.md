---
scores: [{total: 2.4}, {total: 3.6}]
md:
  inputs:
    lists: boolean = false
---

```compmd component=score
params:
  strings: string
---
Score {{strings}}.
```

::: each {in=(md.doc.scores) as=math}
Total :value[2]{of=(string(math.round(math.total)))}.
::: /each
