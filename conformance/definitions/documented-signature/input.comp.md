```compmd component=card signature
doc: |
  A box for one thing: a post's teaser, a recipe, a place to visit.
  Cards in a `grid` make a row of them that wraps.
params:
  tone:
    type: quiet | loud
    default: quiet
    doc: How much the card stands out from the page.
  title: string?
slots:
  default:
    doc: The card's text.
  footer:
    doc: A line under the text, such as a link to read on.
  aside: {}
examples:
  - |
    ::: card
    The harbour at dusk.
    ::: /card
  - "::: card {tone=loud}\nThe market opens at six.\n::: /card"
```
