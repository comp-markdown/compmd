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

`embed-pdf` draws a PDF the document links in place, a page at a time, with Previous and Next and the page's number: minutes under a newsletter, a programme with a post, the slides after a talk. The PDF is a file the document names, in its folder or allowed as remote images are, drawn with pdf.js in the host's strict sandbox. Its fallback, a link to the PDF, is what a reader without the pack follows. On paper the page shown prints, without the buttons.

```compmd component=embed-pdf signature
keywords: [pdf, document, embed, pages, viewer, slides, minutes]
doc: |
  A PDF's pages drawn in place, one at a time, with Previous and Next.
  Write its fallback as a link to the PDF: a reader without the pack follows it, and a screen reader reads it.
params:
  src:
    type: file
    accept: [application/pdf, .pdf]
    doc: The PDF.
  page:
    type: number
    default: 1
    doc: The page shown first, counted from 1.
examples:
  - |
    :: embed-pdf[[The regatta's programme](./files/programme.pdf)] {src=./files/programme.pdf}
```
