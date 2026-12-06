---
md:
  export:
    functions: "*"
---

```compmd function=plots
params:
  count: number
returns: string
doc: A number of plots with the word after it, *1 plot* or *12 plots*.
---
md.number(count, 0, "en-US") + (count == 1.0 ? " plot" : " plots")
```

```compmd function=initials
params:
  name: string
returns: string
doc: The first letter of each word of a name, *MO* for *Maya Okafor*.
---
name.split(" ").map(word, word.substring(0, 1)).join("")
```
