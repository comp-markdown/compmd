---
md:
  data:
    - from: ./harbour.json
      as: harbour
---

::: if {when=(md.data.harbour.title)}
A title.
:: #else
No title.
::: /if

:value[No tags]{of=(md.data.harbour.tags)}

::: if {when=(md.data.harbour.closed)}
Closed.
:: #else
Open.
::: /if
