---
md:
  import:
    - from: ./dist/embed-pdf.js
      names: [embed-pdf]
  export:
    pack: "@comp-markdown/embed-pdf"
    version: "0.1.0"
    names: [embed-pdf]
---

# @comp-markdown/embed-pdf

`embed-pdf` shows a PDF the document links as a card: what it is, its name, pages and size, and a preview of its first pages that scrolls inside the card, with Expand, Open and Download. For minutes under a newsletter, a programme with a post, the slides after a talk. The PDF is a file the document names, in its folder or allowed as remote images are, drawn with pdf.js in the host's strict sandbox. Open shows it in the browser's own viewer and Download saves it, from where it is. Its fallback, a link to the PDF, is what a reader without the pack follows. On paper the card prints with its first page, without the buttons.

```compmd component=embed-pdf signature
keywords: [pdf, document, embed, attachment, preview, slides, minutes]
doc: |
  A PDF as a card: its name, pages and size, a scrolling preview of its first pages, and Expand, Open and Download.
  Write its fallback as a link to the PDF: a reader without the pack follows it, and its text titles the card.
params:
  src:
    type: file
    accept: [application/pdf, .pdf]
    doc: The PDF.
examples:
  - |
    :: embed-pdf[[The regatta's programme](./files/programme.pdf)] {src=./files/programme.pdf}
```
