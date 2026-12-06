---
title: Elm Street Garden
editor: {name: Maya Okafor, phone: 555-0142}
fees: {small: 25, large: 40}
plots: {small: 12, large: 8}
md:
  import:
    - from: ./parts/garden-functions.comp.md
      functions: [plots, initials]
---

```compmd function=yearly
params:
  fee: number
returns: string
doc: A fee for the year, in dollars.
---
md.currency(fee, "USD", "en-US") + " a year"
```

# Plots for next year

There are :value[12 plots]{of=(garden.plots(md.doc.plots.small))} for :value[$25.00 a year]{of=(yearly(md.doc.fees.small))}, and :value[8 plots]{of=(garden.plots(md.doc.plots.large))} for :value[$40.00 a year]{of=(yearly(md.doc.fees.large))}.

— :value[MO]{of=(garden.initials(md.doc.editor.name))}
