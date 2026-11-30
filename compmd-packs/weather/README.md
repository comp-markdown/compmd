# @comp-markdown/weather

A [CompMD](https://compmd.dev/) pack with one component, `weather`: a forecast from data rows of any source, or from a weather service's forecast as a document imports it, each day's name in the document's language, an icon for its weather ([Meteocons](https://github.com/basmilius/weather-icons), MIT, in the pack), and its high and low. It runs in the host's strict sandbox and reaches nothing itself. It is item 12 of [the first components](https://github.com/comp-markdown/compmd/blob/main/docs/first-components.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: ./forecast.csv
      as: forecast
---

:: weather[Berlin: grey, then rain, around 5°C] {rows=(md.data.forecast) date=day condition=weather high=max low=min}
```

- **`rows`** are the days, a row each. **`date`**, **`condition`**, **`high`** and **`low`** name their fields; each is its own name by default (`date`, `condition`, `high`, `low`). Numbers may be text, as a CSV file's are.
- **A day's condition** is one of `clear`, `cloudy`, `overcast`, `fog`, `drizzle`, `sleet`, `rain`, `snow`, `showers`, `snow-showers`, `thunder` and `hail`, or a WMO weather code (WMO code table 4677), which many sources give. A source with its own codes maps them to one of these in the document.
- **`unit`** follows each temperature, `°C` by default; **`days`** shows the first few.
- **`source`** says what the data is: `rows` by default, or a service's forecast in **`forecast`** (below).
- **The text in `[…]`** says the forecast in words: a screen reader's name for it, and what a reader without the component sees.
- **The days' names and numbers** are in the document's language (`md.lang`), or a use's own `lang`.
- **On paper** it prints as drawn; its text follows the page's colours.

## Where a forecast comes from

Any source whose data a document can import (spec §8.6): a file the site writes, a service's JSON, a host's own source. The component reaches nothing itself: the document imports the data, the reader is asked once to allow a remote origin, and until then, as in a plain Markdown reader, the text in `[…]` shows. Credit the source as its terms ask, in the document's own text.

- **`rows`**, the default: a row a day, from a CSV file or any data, its fields named in the use.
- **`open-meteo`:** [Open-Meteo](https://open-meteo.com/)'s daily forecast (`daily=weather_code,temperature_2m_max,temperature_2m_min`), anywhere, with no key; its unit is the response's. Its data is CC BY 4.0; its free API is for non-commercial use, and a commercial site needs [one of its plans](https://open-meteo.com/en/pricing).
- **`nws`:** the US National Weather Service's gridpoint forecast (`https://api.weather.gov/gridpoints/<office>/<x>,<y>/forecast`), for a place in the United States: each day's high with the low of the night after.
- **`bright-sky`:** the Deutscher Wetterdienst's hourly data through [Bright Sky](https://brightsky.dev/) (`/weather?lat=…&lon=…&date=…&tz=…`), gathered into days.

```md
---
md:
  data:
    - from: https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3
      as: berlin
      cache: 1h
---

:: weather[Berlin: grey, then rain] {source=open-meteo forecast=(md.data.berlin)}

Forecast: [Open-Meteo](https://open-meteo.com/), CC BY 4.0.
```

A response the source can't read fails with what the document should import. Another service is a new file in `src/sources/`.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/weather dev     # the test page: demo.comp.md, its data in data/
pnpm --dir compmd-packs/weather test    # the publish check, the component's tests, and the page in Chrome and WebKit
pnpm --dir compmd-packs/weather lint    # eslint and the type check
```

## Licence

MIT. The Meteocons icons are MIT, by Bas Milius; their licence is in `dist/LICENSES.md`.

## Releases

The pack has its own version, in `compmd-packs/versions.json`, released with `cargo make release-packs` (`RELEASING.md`).

- **0.1.0:** the first version.
