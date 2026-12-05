---
md:
  data:
    - from: host:tasks
      as: tasks
---

::: each {in=(md.data.tasks) as=t join=inline sep="; "}
{{t.name}} {{t.start}} :value[]{of=(string(t.spent.orValue(duration("0s"))))}
::: /each
