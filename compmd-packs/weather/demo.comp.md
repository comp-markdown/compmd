---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
---

Each example of `weather` shows its source, then what it draws. A real document imports the forecast from Open-Meteo's URL (`https://api.open-meteo.com/v1/forecast?…&daily=weather_code,temperature_2m_max,temperature_2m_min`); these import a copy of one, `data/berlin.json`, so they show the same days every time.

# A forecast

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: ./data/berlin.json
      as: forecast
---

:: weather[Berlin this week: grey, rain, then snow and a clear, cold Saturday] {forecast=(md.data.forecast)}
````

# The next days only

`days` shows the first few.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: ./data/berlin.json
      as: forecast
---

:: weather[Berlin, the next three days: grey, then rain] {forecast=(md.data.forecast) days=3}
````

# In the document's language

The days' names and the numbers are the document's language, `md.lang` in its frontmatter.

````compmd {render=both}
---
md:
  lang: fr
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: ./data/berlin.json
      as: forecast
---

:: weather[Berlin cette semaine : gris, pluie, puis neige] {forecast=(md.data.forecast)}
````
