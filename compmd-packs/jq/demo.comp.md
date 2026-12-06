---
md:
  import:
    - from: "@comp-markdown/jq@0"
      names: [jq]
---

Each example of `jq` shows its source, then what it outputs.

# A query over the frontmatter

The newsletter's issues are its frontmatter's; the query lists the ones already sent.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/jq@0"
      names: [jq]
issues:
  - { number: 41, title: "Spring tides", sent: true }
  - { number: 42, title: "The harbour wall", sent: true }
  - { number: 43, title: "Night ferries", sent: false }
---

```jq {input=(md.doc.issues) alt="The issues already sent, by number and title"}
map(select(.sent)) | map({number, title})
```
````

# Text, not JSON

`raw` writes strings as text, as `jq -r` does.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/jq@0"
      names: [jq]
crew: [Ana, Bo, Chidi]
---

```jq {input=(md.doc.crew) raw alt="Each crew member's name in capitals"}
.[] | ascii_upcase
```
````

# A data file

Records from a CSV file, counted by harbour.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/jq@0"
      names: [jq]
  data:
    - from: ./data/sailings.csv
      as: sailings
---

```jq {input=(md.data.sailings) alt="How many sailings leave each harbour"}
group_by(.harbour) | map({harbour: .[0].harbour, sailings: length})
```
````

# A query made from data

As a leaf, its `code` computed: here, the field to sum is the document's.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/jq@0"
      names: [jq]
field: passengers
---

:: jq[The passengers of every sailing, added up] {code=("map(." + md.doc.field + " | tonumber) | add") input=([{"passengers": "120"}, {"passengers": "85"}])}
````

# A query jq can't run

What jq says goes to the host's diagnostics, as jq wrote it; the reader sees the query.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/jq@0"
      names: [jq]
---

```jq {input=(3) alt="A query that indexes a number"}
.harbour
```
````
