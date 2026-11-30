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

`weather` draws the weather in one of four views, in the document's language: `now`, small (an icon, the temperature now, today's high and low); `today`, large (a large icon and its details: feels like, wind, humidity, the chance of rain, sunrise and sunset); `daily`, the default (a day a column: its name, an icon, its high and low); and `hourly` (an hour a column, from the hour now). Its data is rows from any source, or a weather service's forecast as the document imports it.

```md
:: weather[Berlin: grey, then rain, around 5°C] {rows=(md.data.forecast) date=day condition=weather high=max low=min}

:: weather[Paris now: 6°C, cloudy] {view=now source=open-meteo forecast=(md.data.paris)}
```

With rows (the default `source`), a row with a `date` is a day, one with a `time` an hour, and the first row is the weather now: `date`, `condition`, `high`, `low`, `time` and `temperature` name their fields (each is its own name by default), the now's details are in fields of their own names (`feels-like`, `wind`, `wind-direction`, `humidity`, `rain-chance`, `sunrise`, `sunset`), and a condition is one of `clear`, `cloudy`, `overcast`, `fog`, `drizzle`, `sleet`, `rain`, `snow`, `showers`, `snow-showers`, `thunder` and `hail`, or a WMO weather code. With a service, `forecast` is its response as imported: `open-meteo` (Open-Meteo's `current`, `hourly` and `daily`), `nws` (the US National Weather Service's gridpoint forecast, its hourly forecast, or a station's latest observation), or `bright-sky` (Bright Sky's, the German Weather Service's data, `/weather` or `/current_weather`). A view whose data the response doesn't hold fails, saying what to import. The text in `[…]` says the weather in words: a screen reader's name for it, and what a reader without the component sees.

```compmd component=weather signature
doc: |
  The weather in one of four views (`view`): now, small; today, large, with its details; a day a column; an hour a
  column; in the document's language. Its data is `rows` from any source, or a service's response as imported, in
  `forecast` (`source` names it).
params:
  view:
    type: now | today | daily | hourly
    default: daily
    doc: What it shows; the weather now, small; today, large, with its details; a day a column; an hour a column.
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
  time:
    type: string
    default: time
    doc: With the `rows` source, the field of an hour's time, an ISO date and time (`2026-12-01T13:00`).
  temperature:
    type: string
    default: temperature
    doc: With the `rows` source, the field of an hour's temperature, or the temperature now.
  unit:
    type: string
    default: "°C"
    doc: With the `rows` source, what follows each temperature; a service's response says its own.
  days:
    type: number?
    doc: The daily view's days, how many; all of them unless set.
  hours:
    type: number
    default: 12
    doc: The hourly view's hours, how many, from the hour now.
examples:
  - |
    :: weather[Two days: cloudy, then rain] {rows=[{"date": "2026-12-01", "condition": "overcast", "high": 6, "low": 2}, {"date": "2026-12-02", "condition": "rain", "high": 5, "low": 2}]}
```
