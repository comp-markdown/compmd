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

`weather` draws a forecast: each day's name in the document's language, an icon for its weather, and its high and low. Its data is rows from any source, or a weather service's forecast as the document imports it.

```md
:: weather[Berlin: grey, then rain, around 5°C] {rows=(md.data.forecast) date=day condition=weather high=max low=min}

:: weather[Berlin, the next three days] {source=open-meteo forecast=(md.data.berlin)}
```

With rows (the default `source`), a row is a day: `date`, `condition`, `high` and `low` name its fields (each is its own name by default), and a day's condition is one of `clear`, `cloudy`, `overcast`, `fog`, `drizzle`, `sleet`, `rain`, `snow`, `showers`, `snow-showers`, `thunder` and `hail`, or a WMO weather code. With a service, `forecast` is its response as imported: `open-meteo` (Open-Meteo's daily forecast), `nws` (the US National Weather Service's gridpoint forecast), or `bright-sky` (Bright Sky's, the German Weather Service's data). The text in `[…]` says the forecast in words: a screen reader's name for it, and what a reader without the component sees.

```compmd component=weather signature
doc: |
  A forecast: each day's name in the document's language, an icon for its weather, and its high and low. Its data is
  `rows` from any source, a row a day, or a service's response as imported, in `forecast` (`source` names it).
params:
  source:
    type: rows | open-meteo | nws | bright-sky
    default: rows
    doc: Where `forecast` comes from; `rows` reads `rows`, a row a day.
  rows:
    type: array?
    doc: With the `rows` source, the days, a row each, such as a CSV file's rows from `md.data`.
  forecast:
    type: object?
    doc: With a service's `source`, its response as the document imports it.
  date:
    type: string
    default: date
    doc: With the `rows` source, the field of a day's date, an ISO date (`2026-12-01`).
  condition:
    type: string
    default: condition
    doc: With the `rows` source, the field of a day's weather, a condition's name or a WMO weather code.
  high:
    type: string
    default: high
    doc: With the `rows` source, the field of a day's highest temperature.
  low:
    type: string
    default: low
    doc: With the `rows` source, the field of a day's lowest temperature.
  unit:
    type: string
    default: "°C"
    doc: With the `rows` source, what follows each temperature; a service's response says its own.
  days:
    type: number?
    doc: How many of its days to show; all of them unless set.
examples:
  - |
    :: weather[Two days: cloudy, then rain] {rows=[{"date": "2026-12-01", "condition": "overcast", "high": 6, "low": 2}, {"date": "2026-12-02", "condition": "rain", "high": 5, "low": 2}]}
```
