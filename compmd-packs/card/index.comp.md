---
md:
  export:
    pack: "@comp-markdown/card"
    version: "0.2.0"
    names: [card]
---

# @comp-markdown/card

`card` is a box with an image on top, then what you write in it, then a footer: a post's teaser, a recipe, a place to visit. Cards in a `grid` make a row of them that wraps.

```md
::: card
### The harbour at dusk

A walk along the old quay, an hour before the boats come in.

:: #image
![Boats at the quay, the lamps just lit](harbour.jpg)

:: #footer
[Read the walk](harbour.comp.md)
::: /card
```

The image is a slot, not a param: it is your document's own image, written as Markdown, so its path is your document's and its alt text says what it shows. The title is the heading you write in the card, at the level your document needs. A card with no image or no footer leaves it out.

Its box has a subtle border, rounded corners and some padding; a use changes them as any box's: `::: card {background=subtle border=none}`. In a plain Markdown reader, a card is its text, then its image, then its footer.

```compmd component=card {padding=m border=subtle border-radius=m}
doc: |
  A box with an image on top, then what you write in it, then a footer: a post's teaser, a recipe, a place to
  visit. Cards in a `grid` make a row of them that wraps.
slots:
  default:
    doc: The card's text, its title a heading at the level your document needs.
  image:
    doc: An image, written as Markdown, so its path is your document's and its alt text says what it shows.
  footer:
    doc: A line under the text, such as a link to read on.
examples:
  - |
    ::: card
    ### The harbour at dusk

    A walk along the old quay, an hour before the boats come in.

    :: #image
    ![Boats at the quay, the lamps just lit](harbour.svg)

    :: #footer
    [Back to the top](#the-harbour-at-dusk)
    ::: /card
---
{{md.slot.image}}

{{md.slot}}

{{md.slot.footer}}
```
