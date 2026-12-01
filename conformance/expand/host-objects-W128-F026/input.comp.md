---
md:
  data:
    - from: host:books
      as: books
    - from: host:bad
      as: bad
---

::: each {in=(md.data.books) as=b join=inline sep="; "}
{{b.title}} [{{b.rating}}]
::: /each

[{{md.data.bad}}]
