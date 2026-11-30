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

`weather` draws a forecast the document imports from [Open-Meteo](https://open-meteo.com/): each day's name in the document's language, an icon for its weather, and its high and low.

```md
---
md:
  data:
    - from: https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3
      as: forecast
---

:: weather[Berlin: grey, then rain, around 5°C] {forecast=(md.data.forecast)}
```

The reader is asked once to allow Open-Meteo's origin; until then, and in a plain Markdown reader, the text in `[…]` shows. Open-Meteo's data is CC BY 4.0, so the forecast credits it.

```compmd component=weather signature
doc: |
  A forecast from Open-Meteo, which the document imports with `daily=weather_code,temperature_2m_max,temperature_2m_min`:
  each day's name in the document's language, an icon for its weather, and its high and low. The text in `[…]` says it
  in words, for a screen reader and a reader without the component.
params:
  forecast:
    type: object
    doc: Open-Meteo's forecast, as the document imports it (`md.data.forecast`), with its `daily` series.
  days:
    type: number?
    doc: How many of its days to show; all of them unless set.
examples:
  - |
    :: weather[Two days: cloudy, then rain] {forecast={"daily": {"time": ["2026-12-01", "2026-12-02"], "weather_code": [3, 61], "temperature_2m_max": [6, 5], "temperature_2m_min": [2, 2]}, "daily_units": {"temperature_2m_max": "°C"}}}
```
