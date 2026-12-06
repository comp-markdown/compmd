---
md:
  import:
    - from: ./dist/jq.js
      names: [jq]
  export:
    pack: "@comp-markdown/jq"
    version: "0.1.0"
    names: [jq]
---

# @comp-markdown/jq

`jq` runs every ` ```jq ` block of a document that imports it with jq 1.8, over `input`, and shows what it outputs; a reader without it sees the query. `input` is any JSON value the document has: its frontmatter's (YAML or TOML), a data file's records, remote data, written as they are, `input=(md.data.releases)`. With `render=both` the block shows the query, then its output. Written as a leaf, its `code` is a param, for a query made from data.

A query jq can't compile, or one that fails on its input, shows the query, and the host reports what jq wrote, as jq wrote it.

```compmd component=jq signature
category: data
keywords: [json, query, filter, data]
doc: |
  Runs every ` ```jq ` block of the document with jq over `input`, and shows what it outputs; a reader without it
  sees the query. Written as a leaf, its `code` is a param.
renders: [jq]
params:
  input:
    type: json?
    doc: What the query runs over, any JSON value; `null` when it isn't given, as `jq -n` runs.
  raw:
    type: boolean
    default: false
    doc: Strings written as text, without quotes, as `jq -r` writes them.
examples:
  - |
    ---
    releases:
      - { version: "2.1.0", stable: true }
      - { version: "2.2.0-rc.1", stable: false }
    ---

    ```jq {input=(md.doc.releases) render=both alt="The stable releases' versions"}
    map(select(.stable)) | .[].version
    ```
```
