---
md:
  import:
    - from: "@comp-markdown/embed-file@0"
      names: [embed-file]
---

Each example of `embed-file` shows its source, then what it draws.

# A file attached

An `embed-file` leaf shows the file its `src` names: the fallback's text says what it is, then its name, kind and size. Download offers the reader the file. Write the fallback as a link to the file: a reader without the pack follows it.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-file@0"
      names: [embed-file]
---

:: embed-file[[The club's budget, as a spreadsheet](./files/budget.csv)] {src=./files/budget.csv}
````

# Several files

One leaf a file, as a list of attachments under the post.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-file@0"
      names: [embed-file]
---

:: embed-file[[The committee's minutes, 3 November](./files/minutes.txt)] {src=./files/minutes.txt}

:: embed-file[[The budget](./files/budget.csv)] {src=./files/budget.csv}
````

# A file that isn't there

The fallback, the link, shows instead, and the host reports the missing file.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/embed-file@0"
      names: [embed-file]
---

:: embed-file[[The regatta's programme](./files/programme.pdf)] {src=./files/programme.pdf}
````
