---
md:
  data:
    - from: host:book
      as: book
---

:value[x]{of=(md.data.book == "book-17" ? "same" : "different")}

:value[x]{of=(md.data.book in ["book-17"] ? "in" : "not in")}

:value[x]{of=(md.data.book.autor)}

:value[x]{of=(md.data.book.title)}
