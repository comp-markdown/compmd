---
md:
  version: 1
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
harvest:
  - {crop: Beans, kg: 42}
  - {crop: Leeks, kg: 25}
  - {crop: Kale, kg: 18}
---

# The harvest

:: chart[Beans 42 kg, leeks 25 kg, kale 18 kg] {type=bar x=crop y=kg rows=(md.doc.harvest)}
