A callout of the document's own:

```compmd component=callout
params:
  kind: tip | warning = tip
slots: [default]
---
::: box {pad=1rem radius=8px border="1px solid"}
{{md.slot}}
::: /box
```

::: callout {kind=warning}
Check the forecast before you leave.
::: /callout
