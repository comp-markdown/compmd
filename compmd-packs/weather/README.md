# @comp-markdown/weather

A [CompMD](https://compmd.dev/) pack with one component, `weather`: a forecast from data rows, from whatever source a document imports, each day's name in the document's language, an icon for its weather ([Meteocons](https://github.com/basmilius/weather-icons), MIT, in the pack), and its high and low. It runs in the host's strict sandbox and reaches nothing itself. It is item 12 of [the first components](https://github.com/comp-markdown/compmd/blob/main/docs/first-components.md).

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
- **The text in `[…]`** says the forecast in words: a screen reader's name for it, and what a reader without the component sees.
- **The days' names and numbers** are in the document's language (`md.lang`), or a use's own `lang`.
- **On paper** it prints as drawn; its text follows the page's colours.

## Where a forecast comes from

Any source whose data a document can import (spec §8.6): a file the site writes, a service's JSON, a host's own source. The reader is asked once to allow a remote origin, and until then, as in a plain Markdown reader, the text in `[…]` shows. Credit the source as its terms ask, in the document's own text.

**Open-Meteo**, for one, needs no key, and gives WMO codes. Its daily forecast comes as one list per field, so the document makes the rows:

```md
---
md:
  data:
    - from: https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3
      as: om
      cache: 1h
---

:: weather[Berlin: grey, then rain] {rows=([0, 1, 2].map(i, {"date": md.data.om.daily.time[i], "condition": md.data.om.daily.weather_code[i], "high": md.data.om.daily.temperature_2m_max[i], "low": md.data.om.daily.temperature_2m_min[i]}))}

Forecast: [Open-Meteo](https://open-meteo.com/), CC BY 4.0.
```

Its data is CC BY 4.0, so the document credits it; its free API is for non-commercial use, under 10,000 calls a day, and a commercial site needs [one of its plans](https://open-meteo.com/en/pricing).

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
