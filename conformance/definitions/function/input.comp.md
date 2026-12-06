```compmd function=slug
params:
  title: string
  limit: int = 40
  words: list<string>?
returns: string
doc: The title in lower case, with its spaces as dashes.
---
title.lowerAscii().replace(" ", "-")
  .substring(0, limit)
```

```compmd function=wifiEscape signature
params:
  text: string
returns: string
```
