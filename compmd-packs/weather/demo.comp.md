---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
---

Each example of `weather` shows its source, then what it draws. The first reads a CSV file of `data/`; the others a weather service's forecast by URL, which the page asks you to allow once for each.

# From a CSV file

A file of days, its fields named in the use.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: ./data/forecast.csv
      as: forecast
---

:: weather[Berlin this week: grey, rain, then snow and a clear, cold Saturday] {rows=(md.data.forecast) date=day condition=weather high=max low=min}
````

# From Open-Meteo

Open-Meteo's daily forecast, anywhere in the world, in the document's language and in °F as the URL asks.

````compmd {render=both}
---
md:
  lang: fr
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: https://api.open-meteo.com/v1/forecast?latitude=48.86&longitude=2.35&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=4&temperature_unit=fahrenheit
      as: paris
      cache: 1h
---

:: weather[Paris, les quatre prochains jours] {source=open-meteo forecast=(md.data.paris)}

Prévisions : [Open-Meteo](https://open-meteo.com/), CC BY 4.0.
````

# From the US National Weather Service

A gridpoint's forecast, for a place in the United States: its days, the high of each and the low of the night after.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: https://api.weather.gov/gridpoints/LWX/96,70/forecast
      as: washington
      cache: 1h
---

:: weather[Washington, D.C., this week] {source=nws forecast=(md.data.washington) days=5}

Forecast: the National Weather Service.
````

# From Bright Sky

The German Weather Service's data through Bright Sky, an hour a record, gathered into days in the place's time zone: here a fixed week, a forecast before it and the weather recorded after.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: https://api.brightsky.dev/weather?lat=52.52&lon=13.41&date=2026-12-01&last_date=2026-12-05&tz=Europe/Berlin
      as: berlin
      cache: 1h
---

:: weather[Berlin, the first days of December 2026] {source=bright-sky forecast=(md.data.berlin) days=4}

Weather: the Deutscher Wetterdienst, through [Bright Sky](https://brightsky.dev/).
````
