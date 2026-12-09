+++
id = "01a22d8d-cdcc-7170-93ca-0008a0bf3aba"
number = 235
title = "Component: weather"
status = "approved"
tasks = ["CMD-323"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-11-30T17:43:17Z
updated = 2026-11-30T23:58:33Z
+++

Round 3, from c13 to c17: one `weather` component with four views, the examples asked for, and the sources from round 2 (rows from a CSV file; Open-Meteo, the NWS and Bright Sky by URL), which now draw on the test page (CMD-491).

## The views (`view`)

- `now`, small: an icon, the temperature now, today's high and low (`views/now.ts`).
- `today`, large: a large animated icon (Meteocons' are animated), the temperature now, today's high and low, and the details: feels like, wind with an arrow the way it blows, humidity, the chance of rain, sunrise and sunset (`views/today.ts`). Labelled in the box's language for the languages in `words.ts` (en, de, fr, es, it, nl, pt, tr), English otherwise; a detail the data doesn't give is left out.
- `daily`, the default, as before (`views/daily.ts`).
- `hourly`: an hour a column from the hour now, its chance of rain when there is one, `hours` of them, 12 by default; a night's hour has a night's icon (`views/hourly.ts`).

## The data

`Forecast` holds the weather now, hours and days, as much as a response gives (`forecast.ts`, `sources/source.ts`):

- **Open-Meteo:** `current=`, `hourly=`, `daily=` (with sunrise, sunset and the day's chance of rain).
- **NWS:** a gridpoint's forecast (days), its hourly forecast (hours, the days they make, the weather now), or a station's latest observation (now).
- **Bright Sky:** `/weather` (hours, days, its first hour now) or `/current_weather` (now).
- **Rows:** a row with `date` a day, with `time` an hour, the first the weather now with its details in fields of their own names.

A view whose data the response doesn't hold fails, saying what to import, per source (`*_NEEDS`). One file of tests per source.

## The examples (c14)

- A select input of places, each forecast imported once, the today view drawing the place picked.
- A trip's date in the frontmatter, `trip`, a date input defaulting to it, and the CSV's days from that date.
- Plus one per view: today and hourly from CSV files (offline), now from Open-Meteo, hourly from the NWS.

## Three fixes the examples needed, outside the pack

- **`@compmd/devtools`:** an input inside an example (`exampleSet`) changed nothing, in the editor, the editors' preview and the pack page alike: the editor now keeps each example's inputs and opens the document again with them (`exampleInputs`), as it does for the document's own (`editor.ts`).
- **`@compmd/sandbox`, host mode:** a document opened again (data arriving from an origin the reader allowed) was spliced in beside the old page instead of replacing it, so the whole demo showed twice; host mode ignored `replace`. The rule is now one function, `applySplices` (`@compmd/render`, `apply-splices.ts`), which the page's frame and the host's page both use.
- The new sandbox test: a host-mode page opened again holds the new document alone.

## Look

Muted text from the host's theme (`--compmd-text-muted`). Looked at in the browser: every example, the services' with their origins allowed, and the place select switching from Paris to Berlin.

## Tests

Unit: each source, the words, the views (now, today in French with its arrow, hourly from now with a night's icon, a missing detail, the failure saying what to import). The page, in Chrome and WebKit: today with its details, the days, the trip's days from the frontmatter and after the reader picks a date, the hours. The renderer's, sandbox's, Developer Tools' and editors' preview's suites.
