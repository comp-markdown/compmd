---
md:
  import:
    - from: "@comp-markdown/chart@0"
      names: [chart]
  data:
    - from: ../data/sales.csv
      as: sales
      schema: {month: string, region: string, amount: number}
---

# The quarter's sales

Every month, by region.

:: chart[Sales by region, side by side] {type=bar rows=(md.data.sales) x=month y=amount series=region stack=grouped}

The months together.

:: chart[Sales by month] {type=bar rows=(md.data.sales) x=month y=amount}

Each region's share, stacked.

:: chart[Sales by region, stacked] {type=bar rows=(md.data.sales) x=month y=amount series=region}
