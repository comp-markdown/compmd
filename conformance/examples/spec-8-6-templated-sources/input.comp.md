---
md:
  data:
    - from: https://api.example.com/sales?from={{md.input.from}}&region={{md.input.region}}
      as: sales
    - from: ./sales-{{md.input.year}}.csv
      as: year
---
