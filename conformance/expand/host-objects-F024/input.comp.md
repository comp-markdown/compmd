---
md:
  data:
    - from: host:book
      as: book
    - from: host:broken
      as: broken
---

:value[x]{of=(md.data.book.autor)}

{{md.data.book.author}}

:value[x]{of=(md.data.book == "book-17" ? "a" : "b")}

:value[x]{of=(md.data.broken.author.name)}

{{md.data.broken.title}} :value[x]{of=(md.data.broken.author.name)}
