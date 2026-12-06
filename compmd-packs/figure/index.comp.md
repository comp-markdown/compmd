---
md:
  export:
    pack: "@comp-markdown/figure"
    version: "0.4.0"
    names: [figure]
---

# @comp-markdown/figure

`figure` is an image with its caption under it: a post's photo, a newsletter's chart, a recipe's dish. The caption is written once, and is the image's text alternative too.

```md
:: figure[Boats at the quay, the lamps just lit.] {src="images/harbour.jpg"}
```

The caption is the text in `[…]`, the use's fallback: a plain Markdown reader shows it where the figure is, and the image's alt is its text. The image is your document's: `images/harbour.jpg` is next to the document that uses the figure, wherever the figure comes from. Its box has a little space above and below; a use changes it as any box's, `{width=20rem}`. A reader can zoom into it and show it over the whole window, with the buttons in its corner; `{controls=false}` takes them away. It prints as it shows, without the buttons.

```compmd component=figure {padding-block=s controls}
doc: |
  An image with its caption under it: a post's photo, a newsletter's chart, a recipe's dish. The caption is the
  text in `[…]`, written once, and is the image's text alternative too.
params:
  src:
    type: string
    doc: The image, a path from the document that uses the figure.
examples:
  - |
    :: figure[Boats at the quay, the lamps just lit.] {src="images/harbour.svg"}
---
![{{md.fallback}}]({{src}})

{{md.fallback}}
```
