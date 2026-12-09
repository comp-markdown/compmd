---
md:
  import:
    - from: "@comp-markdown/embed-pdf@0"
      names: [embed-pdf]
---

Each example of `embed-pdf` shows its source, then what it draws.

# A PDF in the post

An `embed-pdf` leaf shows the PDF its `src` names as a card: the fallback's text says what it is, then its name, pages and size, and a preview of its first pages scrolls inside it. Expand shows a whole page at once; Open shows the PDF in the browser's own viewer; Download saves it. Write the fallback as a link to the PDF: a reader without the pack follows it.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-pdf@0"
      names: [embed-pdf]
---

:: embed-pdf[[The regatta's programme](./files/programme.pdf)] {src=./files/programme.pdf}
````

# A PDF that isn't there

The fallback, the link, shows instead, and the host reports the missing file.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-pdf@0"
      names: [embed-pdf]
---

:: embed-pdf[[The November minutes](./files/minutes.pdf)] {src=./files/minutes.pdf}
````
