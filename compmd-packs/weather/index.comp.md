---
md:
  import:
    - from: ./dist/weather.js
      names: [weather]
  export:
    pack: "@comp-markdown/weather"
    version: "0.1.0"
    names: [weather]
---

# @comp-markdown/weather

`weather` draws a forecast from data rows, from whatever source a document imports: each day's name in the document's language, an icon for its weather, and its high and low.

```md
:: weather[Berlin: grey, then rain, around 5°C] {rows=(md.data.forecast) date=day condition=weather high=max low=min}
```

A row is a day. `date`, `condition`, `high` and `low` name its fields (each is its own name by default); a day's condition is one of `clear`, `cloudy`, `overcast`, `fog`, `drizzle`, `sleet`, `rain`, `snow`, `showers`, `snow-showers`, `thunder` and `hail`, or a WMO weather code (WMO code table 4677), which many sources give. `unit` follows each temperature, `°C` by default. The text in `[…]` says the forecast in words: a screen reader's name for it, and what a reader without the component sees.

```compmd component=weather signature
doc: |
  A forecast from data rows, a row a day, from any source: each day's name in the document's language, an icon for
  its weather, and its high and low. A day's condition is a name (`clear`, `cloudy`, `overcast`, `fog`, `drizzle`,
  `sleet`, `rain`, `snow`, `showers`, `snow-showers`, `thunder`, `hail`) or a WMO weather code.
params:
  rows:
    type: array
    doc: The days, a row each, such as a CSV file's rows from `md.data`.
  date:
    type: string
    default: date
    doc: The field of a day's date, an ISO date (`2026-12-01`).
  condition:
    type: string
    default: condition
    doc: The field of a day's weather, a condition's name or a WMO weather code.
  high:
    type: string
    default: high
    doc: The field of a day's highest temperature.
  low:
    type: string
    default: low
    doc: The field of a day's lowest temperature.
  unit:
    type: string
    default: "°C"
    doc: What follows each temperature.
  days:
    type: number?
    doc: How many of its days to show; all of them unless set.
examples:
  - |
    :: weather[Two days: cloudy, then rain] {rows=[{"date": "2026-12-01", "condition": "overcast", "high": 6, "low": 2}, {"date": "2026-12-02", "condition": "rain", "high": 5, "low": 2}]}
```
