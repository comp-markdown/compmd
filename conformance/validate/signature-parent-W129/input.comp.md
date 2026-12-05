```compmd component=tabs
slots: [default]
---
{{md.slot}}
```

```compmd component=tab
parent: tabs
slots: [default]
---
{{md.slot}}
```

```compmd component=panel
slots: [default]
---
::: tab
{{md.slot}}
::: /tab
```

::: tabs
::: tab
Inside its parent.
::: /tab
::: /tabs

::: tab
Outside it, with a warning.
::: /tab

::: panel
A definition's use of `tab` is checked where the definition is used, not in its body.
::: /panel
