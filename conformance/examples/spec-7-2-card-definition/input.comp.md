```compmd component=card {display=flex flex-direction=column gap=s padding=m border=subtle border-radius=m class=(tone)}
params:
  title: string
  icon: string = "info"
  tone: info | warn = info
slots: [default, footer]
---
# {{title}}
{{md.slot}}

{{md.slot.footer}}
```
