---
md:
  version: 1
  import:
    - from: "@myorg/charts@1"
      names: [chart]
  inputs:
    from: date = (md.today())
    region: all | eu | us = all
  data:
    - from: ./sales.csv
      as: sales
      schema: {date: date, region: string, amount: number}
---

:: date-input[From: today] {bind=from}
:: select-input[Region: all] {bind=region}

:: chart[Sales by day] {rows=(md.data.sales.filter(s, s.date >= md.input.from && (md.input.region == "all" || s.region == md.input.region)))}
