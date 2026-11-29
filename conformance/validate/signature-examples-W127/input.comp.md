```compmd component=card
doc: [not, text]
params:
  tone: quiet | loud = quiet
slots: [default]
examples:
  - |
    ::: card {tone=loud}
    Fine, and {{md.doc.missing}}.
    ::: /card
  - "::: card {tone=shouting}\nA tone the card doesn't take.\n::: /card"
---
{{md.slot}}
```

```compmd component=pick
params:
  items: array
examples:
  - |
    :: pick[The third item] {items=([1])}
---
The third is :value[an item]{of=(string(items[2]))}.
```

```compmd component=tip
params:
  tone:
    type: string
    doc: {tone: quiet}
slots:
  default:
    doc: 3
examples: A tip, not a list.
---
{{md.slot}}
```
