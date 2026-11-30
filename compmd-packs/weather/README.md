# @comp-markdown/weather

A [CompMD](https://compmd.dev/) pack with one component, `weather`: a forecast a document imports from [Open-Meteo](https://open-meteo.com/), each day's name in the document's language, an icon for its weather ([Meteocons](https://github.com/basmilius/weather-icons), MIT, in the pack), and its high and low. It runs in the host's strict sandbox, and reaches nothing itself: the document imports the forecast, and the reader allows Open-Meteo's origin once. It is item 12 of [the first components](https://github.com/comp-markdown/compmd/blob/main/docs/first-components.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/weather@0"
      names: [weather]
  data:
    - from: https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.41&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3
      as: forecast
      cache: 1h
---

:: weather[Berlin: grey, then rain, around 5°C] {forecast=(md.data.forecast)}
```

- **`forecast`** is Open-Meteo's response, imported with `daily=weather_code,temperature_2m_max,temperature_2m_min` (and `&temperature_unit=fahrenheit` for °F). A day without a code shows Meteocons' "not available"; a missing temperature, a dash.
- **`days`** shows the first few of its days; all of them unless set.
- **The text in `[…]`** says the forecast in words: what a screen reader reads as the forecast's name, and what a reader without the component, or who hasn't allowed Open-Meteo yet, sees.
- **The days' names and numbers** are in the document's language (`md.lang`), or a use's own `lang`.
- **On paper** it prints as drawn; its text follows the page's colours.

## Open-Meteo's terms

Open-Meteo's data is [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): the forecast credits it, with a link under the days. Its free API is for **non-commercial use**, under 10,000 calls a day; a commercial site needs [one of its plans](https://open-meteo.com/en/pricing), with its own URL. A data import's `cache` keeps the calls down: each reader's browser asks once in that time.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/weather dev     # the test page: demo.comp.md, with a copy of a forecast in data/
pnpm --dir compmd-packs/weather test    # the publish check, the component's tests, and the page in Chrome and WebKit
pnpm --dir compmd-packs/weather lint    # eslint and the type check
```

## Licence

MIT. The Meteocons icons are MIT, by Bas Milius; their licence is in `dist/LICENSES.md`.

## Releases

The pack has its own version, in `compmd-packs/versions.json`, released with `cargo make release-packs` (`RELEASING.md`).

- **0.1.0:** the first version.
