---
md:
  import:
    - from: ./dist/embed-file.js
      names: [embed-file]
  export:
    pack: "@comp-markdown/embed-file"
    version: "0.1.0"
    names: [embed-file]
---

# @comp-markdown/embed-file

`embed-file` shows a file the document links as an attachment: what it is, its name, kind and size, and a Download button that offers the reader the file. The component never reads the file: it gets its details only, and the host offers the file from where it is, on the reader's click. A reader without the pack gets the fallback, which should be a link to the file.

```compmd component=embed-file signature
keywords: [attachment, file, download, spreadsheet, document]
doc: |
  A file the document links, as an attachment with a Download button. Its fallback is a link to the file, for a reader
  without the pack; its text says what the file is.
params:
  src:
    type: file
    read: false
    doc: The file, in the document's folder or on another site, which the reader allows first.
examples:
  - |
    :: embed-file[[The club's budget, as a spreadsheet](./files/budget.csv)] {src=./files/budget.csv}
```
