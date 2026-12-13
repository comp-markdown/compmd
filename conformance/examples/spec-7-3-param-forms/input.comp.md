```compmd component=chart signature
params:
  tone: info | warn = info              # short form
  icon: string?
  level: L | M | H | Q?                 # an optional enum
  meta:                                 # long form
    type: object
    default: {a: 1}
    doc: Extra data passed to the chart
```
