---
md:
  export:
    pack: "@compmd/basics"
    version: "1.0.0"
    names: "*"
---

The components a sandbox ships with the processor, for every document its host renders: their code is the host's own,
so each is a component the host implements (spec §7.1), served when the host lists this pack as ambient.

```compmd component=foldable signature
category: layout
keywords: [collapse, expand, details, accordion, faq, design]
doc: A section the reader folds and unfolds, its content under its summary.
params:
  summary: string
  open: boolean = false
slots: [default]
```

```compmd component=tabs signature
category: layout
keywords: [tab, panels, switch, code group, install, design]
doc: Tabs, one shown at a time, the reader choosing which by its label. Each `tab` in it is one; a code group is tabs that each hold a code block.
params:
  selected:
    type: input<string>?
    doc: The selected tab's label; the first tab when none is. Two tabs bound to one input switch together.
slots: [default]
```

```compmd component=steps signature
category: layout
keywords: [numbered, how to, tutorial, guide, list, design]
doc: Numbered steps, for a how-to. An ordered list in it is drawn as steps, each item a number on the line that joins them; its fallback is the list itself.
params: {}
slots: [default]
```

```compmd component=tab signature
parent: tabs
category: layout
doc: One tab of `tabs`, labelled `label`; on its own, its content.
params:
  label: string
slots: [default]
```
