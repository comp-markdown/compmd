---
md:
  data:
    - from: host:books
      as: books
    - from: host:other
      as: other
    - from: host:author
      as: author
---

::: each {in=(md.data.books) as=b join=inline sep="; "}
{{b.title}} [{{b.author.name}}]
::: /each

::: each {in=(md.data.books) as=b join=inline sep="; "}
{{b.title}} [{{b.author.country.name}}]
::: /each

::: each {in=(md.data.books) as=b join=inline sep="; "}
{{b.title}} :value[x]{of=(string(has(b.author)) + "/" + string(has(b.author.country)))}
::: /each

::: each {in=(md.data.books) as=b join=inline sep="; "}
{{b.title}} :value[x]{of=(string(b.author == md.data.other.author))}
::: /each

::: each {in=(md.data.books) as=b join=inline sep="; "}
{{b.title}} :value[x]{of=(string(b.rating.orValue(0.0)))} [{{b.rating}}]
::: /each

::: each {in=(md.data.books) as=b join=inline sep="; "}
{{b.title}} :value[x]{of=(b.?author.optMap(a, a.name).orValue("none"))} [:value[x]{of=(b.?author.optMap(a, a.name))}]
::: /each

:value[x]{of=(md.list(md.data.author.books.map(x, x.title)))}, :value[x]{of=(string(md.data.author.books.exists(x, has(x.rating) && x.rating.value() > 4.0)))}, :value[x]{of=(string(size(md.data.author.books.filter(x, has(x.author)))))}, :value[x]{of=(string(md.data.books[0] in md.data.author.books))}.

:value[x]{of=(md.list(md.data.books.map(b, {"title": b.title, ?"rating": b.rating}).filter(r, "rating" in r).map(r, r.title)))}, :value[x]{of=(string(size([?md.data.books[2].rating, ?md.data.books[0].rating])))}.
