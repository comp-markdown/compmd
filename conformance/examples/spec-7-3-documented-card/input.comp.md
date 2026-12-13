```compmd component=card signature
doc: A box with an image on top, then what you write in it, then a footer.
slots:
  default:
    doc: The card's text, its title a heading at the level your document needs.
  footer:
    doc: A line under the text, such as a link to read on.
examples:
  - |
    ::: card
    ### The harbour at dusk

    A walk along the old quay, an hour before the boats come in.

    :: #footer
    [Read the walk](harbour.comp.md)
    ::: /card
```
