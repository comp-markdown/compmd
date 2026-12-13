# @comp-markdown/weather

A [CompMD](https://compmd.dev/) pack with one component, `weather`: the weather from data rows of any source, or from a weather service's forecast as a document imports it, in one of four views, in the document's language, with animated icons for the weather ([Meteocons](https://github.com/basmilius/weather-icons), MIT, in the pack). It runs in the host's strict sandbox and reaches nothing itself. It is item 12 of [the first components](https://github.com/comp-markdown/compmd/blob/main/docs/first-components.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/weather@1"
      names: [weather]
  data:
    - from: ./forecast.csv
      as: forecast
---

:: weather[Berlin: grey, then rain, around 5°C] {rows=(md.data.forecast) date=day condition=weather high=max low=min}
```

- **`view`** is what it shows: `now`, small (an icon, the temperature now, today's high and low); `today`, large (a large icon and its details: feels like, wind with an arrow the way it blows, humidity, the chance of rain, sunrise and sunset, labelled in the document's language, English where the pack doesn't know it); `daily`, the default (a day a column); `hourly` (an hour a column from the hour now, its chance of rain, `hours` of them, 12 by default). A detail the data doesn't give is left out; a view whose data it doesn't hold fails, saying what to import.
- **`rows`**: a row with a `date` is a day, one with a `time` an hour, and the first row is the weather now. **`date`**, **`condition`**, **`high`**, **`low`**, **`time`** and **`temperature`** name their fields; each is its own name by default. The now's details are in fields of their own names: `feels-like`, `wind` (a number in km/h, or text with its unit, `12 mph`), `wind-direction` (degrees), `humidity`, `rain-chance` (percentages), `sunrise`, `sunset`. Numbers may be text, as a CSV file's are.
- **A day's condition** is one of `clear`, `cloudy`, `overcast`, `fog`, `drizzle`, `sleet`, `rain`, `snow`, `showers`, `snow-showers`, `thunder` and `hail`, or a WMO weather code (WMO code table 4677), which many sources give. A source with its own codes maps them to one of these in the document.
- **`unit`** follows each temperature, `°C` by default; **`days`** shows the first few.
- **`source`** says what the data is: `rows` by default, or a service's forecast in **`forecast`** (below).
- **The text in `[…]`** says the forecast in words: a screen reader's name for it, and what a reader without the component sees.
- **The days' names and numbers** are in the document's language (`md.lang`), or a use's own `lang`.
- **Inputs and the frontmatter** pick what it shows, as anywhere in a document: a select input of places choosing among forecasts imported once, `forecast=(md.input.place == "berlin" ? md.data.berlin : md.data.paris)`, or a date from the frontmatter, which a date input may change, keeping the rows from that day: `rows=(md.data.forecast.filter(r, r.day >= md.input.from))`. The demo has both.
- **On paper** it prints as drawn; its text and muted text follow the host's theme (`--compmd-text-muted`).

## Where a forecast comes from

Any source whose data a document can import (spec §8.6): a file the site writes, a service's JSON, a host's own source. The component reaches nothing itself: the document imports the data, the reader is asked once to allow a remote origin, and until then, as in a plain Markdown reader, the text in `[…]` shows. Credit the source as its terms ask, in the document's own text.

- **`rows`**, the default: from a CSV file or any data, its fields named in the use.
- **`open-meteo`:** [Open-Meteo](https://open-meteo.com/), anywhere, with no key, its units the response's: `daily=weather_code,temperature_2m_max,temperature_2m_min` for the daily view (with `sunrise,sunset,precipitation_probability_max` for today's details), `hourly=weather_code,temperature_2m,precipitation_probability,is_day` for the hourly one, `current=weather_code,temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_direction_10m,is_day` for now and today. Its data is CC BY 4.0; its free API is for non-commercial use, and a commercial site needs [one of its plans](https://open-meteo.com/en/pricing).
- **`nws`:** the US National Weather Service, for a place in the United States: a gridpoint's forecast (`https://api.weather.gov/gridpoints/<office>/<x>,<y>/forecast`), each day's high with the low of the night after; its hourly forecast (`…/forecast/hourly`), hours, the days they make and the weather now; or a station's latest observation (`/stations/<station>/observations/latest`), the weather now.
- **`bright-sky`:** the Deutscher Wetterdienst's data through [Bright Sky](https://brightsky.dev/): `/weather?lat=…&lon=…&date=…&tz=…`, an hour a record, gathered into days, its first hour the weather now; or `/current_weather?lat=…&lon=…`, the weather now.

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

Apache 2.0. The Meteocons icons are MIT, by Bas Milius; their licence is in `dist/LICENSES.md`.

## Releases

The pack has its own version, in `compmd-packs/versions.json`, released with `cargo make release-packs` (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/weather@1`.
- **0.1.0:** the first version.
