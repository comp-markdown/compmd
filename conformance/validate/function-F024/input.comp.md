---
title: Harbour notes
---

```compmd function=wordCount
params:
  text: string
returns: int
---
text + " words"
```

```compmd function=reading
params:
  text: string
returns: string
---
string(wordCount(text)) + " to read"
```

```compmd function=late
params:
  when: timestamp
returns: boolean
---
when > md.now()
```

# :value[Harbour notes]{of=(slugg(md.doc.title))}
