---
md:
  import:
    - from: "@comp-markdown/embed-pdf@0"
      names: [embed-pdf]
---

Each example of `embed-pdf` shows its source, then what it draws.

# A PDF in the post

An `embed-pdf` leaf draws the PDF its `src` names, a page at a time: Previous and Next turn the pages. Write the fallback as a link to the PDF: a reader without the pack follows it.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-pdf@0"
      names: [embed-pdf]
---

:: embed-pdf[[The regatta's programme](./files/programme.pdf)] {src=./files/programme.pdf}
````

# From a later page

`page` opens it at another page.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-pdf@0"
      names: [embed-pdf]
---

:: embed-pdf[[How to enter the regatta](./files/programme.pdf)] {src=./files/programme.pdf page=2}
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
