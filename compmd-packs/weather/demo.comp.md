---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
---

Each example of `weather` shows its source, then what it draws. Those from CSV files read `data/`; the others a weather service's forecast by URL, which the page asks you to allow once for each.

# Today, large

`view=today`: the weather now with its details, from a row of a CSV file, its details in fields of their own names.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: ./data/now.csv
      as: now
---

:: weather[Berlin now: 6°C and cloudy, feels like 3°C, a light westerly wind] {view=today rows=(md.data.now)}
````

# A day a column, from a CSV file

The default view: a file of days, its fields named in the use.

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

# From a date in the frontmatter

A trip's first day in the frontmatter, `trip`, which a date input lets the reader change: the forecast from that day on.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  inputs:
    from: date = (md.doc.trip)
  data:
    - from: ./data/forecast.csv
      as: forecast
trip: "2026-12-03"
---

:: date-input[Arriving: 3 December] {bind=from}

:: weather[The trip's days: showers, snow, then clear] {rows=(md.data.forecast.filter(r, r.day >= md.input.from)) date=day condition=weather high=max low=min days=3}
````

# An hour a column

`view=hourly`: the hours from the hour now, each with its chance of rain when there is one.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: ./data/hours.csv
      as: hours
---

:: weather[This afternoon: cloudy, rain from five] {view=hourly rows=(md.data.hours)}
````

# Now, small, from Open-Meteo

`view=now`: Open-Meteo's weather now, anywhere in the world, in the document's language and in °F as the URL asks.

````compmd {render=both}
---
md:
  lang: fr
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: https://api.open-meteo.com/v1/forecast?latitude=48.86&longitude=2.35&current=weather_code,temperature_2m,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1&temperature_unit=fahrenheit
      as: paris
      cache: 15m
---

:: weather[Paris, maintenant] {view=now source=open-meteo forecast=(md.data.paris)}

Prévisions : [Open-Meteo](https://open-meteo.com/), CC BY 4.0.
````

# Pick a place

A select input of places, each place's forecast imported once: changing the place draws its weather, with no new fetch.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  inputs:
    place: paris | berlin | washington = paris
  data:
    - from: https://api.open-meteo.com/v1/forecast?latitude=48.86&longitude=2.35&current=weather_code,temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,is_day&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max&timezone=auto&forecast_days=1
      as: paris
      cache: 15m
    - from: https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&current=weather_code,temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,is_day&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max&timezone=auto&forecast_days=1
      as: berlin
      cache: 15m
    - from: https://api.open-meteo.com/v1/forecast?latitude=38.9&longitude=-77.04&current=weather_code,temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,is_day&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max&timezone=auto&forecast_days=1
      as: washington
      cache: 15m
---

:: select-input[Place: Paris] {bind=place}

:: weather[Today's weather in the place picked] {view=today source=open-meteo forecast=(md.input.place == "berlin" ? md.data.berlin : md.input.place == "washington" ? md.data.washington : md.data.paris)}

Forecast: [Open-Meteo](https://open-meteo.com/), CC BY 4.0.
````

# Hourly, from the US National Weather Service

A gridpoint's hourly forecast, for a place in the United States: the next twelve hours.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: https://api.weather.gov/gridpoints/LWX/96,70/forecast/hourly
      as: washington
      cache: 15m
---

:: weather[Washington, D.C., the next twelve hours] {view=hourly source=nws forecast=(md.data.washington)}

Forecast: the National Weather Service.
````

# A day a column, from Bright Sky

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
