---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
---

Each example of `weather` shows its source, then what it draws. The data is in `data/`; a real document imports it from wherever its forecast comes from.

# A forecast

A CSV file of days, its fields named in the use.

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

# WMO codes, and the next days only

A source that gives WMO weather codes, each field its own name; `days` shows the first few.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: ./data/codes.json
      as: forecast
---

:: weather[The next two days: grey, then rain] {rows=(md.data.forecast) days=2}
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
    - from: ./data/forecast.csv
      as: forecast
---

:: weather[Berlin cette semaine : gris, pluie, puis neige] {rows=(md.data.forecast) date=day condition=weather high=max low=min}
````
