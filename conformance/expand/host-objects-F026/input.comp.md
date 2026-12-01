---
md:
  data:
    - from: host:book
      as: book
    - from: host:books
      as: books
---

:value[none]{of=(md.data.book.title)}
