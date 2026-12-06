---
md:
  export:
    functions: "*"
---

# Text functions

```compmd function=shout
params:
  text: string
returns: string
doc: The text in capitals, with an exclamation mark.
---
upper(text) + "!"
```

```compmd function=upper
params:
  text: string
returns: string
---
text.upperAscii()
```
