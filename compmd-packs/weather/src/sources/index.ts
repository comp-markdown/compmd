// The sources a forecast can come from, each turning its data into the weather now, hours and days: rows of any source,
// or a weather service's response as a document imports it. A new source is a new file here and its line in `SOURCES`.
import { BRIGHT_SKY_NEEDS, fromBrightSky } from "./bright-sky.ts";
import { fromNws, NWS_NEEDS } from "./nws.ts";
import { fromOpenMeteo, OPEN_METEO_NEEDS } from "./open-meteo.ts";
import { fromRows, type Fields } from "./rows.ts";
import { SourceError, type Forecast } from "./source.ts";

export type { Forecast } from "./source.ts";
export { SourceError };

/** The names a use gives `source`. */
export type SourceName = "rows" | "open-meteo" | "nws" | "bright-sky";

/** What a use shows: the weather now, small; today, large; a day a column; an hour a column. */
export type View = "now" | "today" | "daily" | "hourly";

/** What a source reads: the use's rows and their fields, or a service's response. */
export interface SourceInput extends Fields {
  rows?: unknown;
  forecast?: unknown;
  unit: string;
}

const ROWS_NEEDS: Record<View, string> = {
  daily: "rows with a `date` each",
  hourly: "rows with a `time` each",
  now: "a row with the weather now",
  today: "a row with the weather now",
};

const SOURCES: Record<SourceName, { read: (input: SourceInput) => Forecast; needs: Record<View, string> }> = {
  rows: { read: ({ rows, unit, ...fields }) => fromRows(rows, fields, unit), needs: ROWS_NEEDS },
  "open-meteo": { read: ({ forecast }) => fromOpenMeteo(forecast), needs: OPEN_METEO_NEEDS },
  nws: { read: ({ forecast }) => fromNws(forecast), needs: NWS_NEEDS },
  "bright-sky": { read: ({ forecast }) => fromBrightSky(forecast), needs: BRIGHT_SKY_NEEDS },
};

/** Whether `forecast` holds what `view` shows. */
function holds(forecast: Forecast, view: View): boolean {
  if (view === "daily") return forecast.days.length > 0;
  if (view === "hourly") return forecast.hours.length > 0;
  return forecast.now !== undefined;
}

/**
 * The forecast `source` reads from `input`, for `view`. Throws a `SourceError` when a service's forecast isn't there yet
 * (its import not loaded, or its origin not allowed), when the fallback shows meanwhile, and when it doesn't hold what
 * `view` shows, saying what to import.
 */
export function forecastFrom(source: SourceName, input: SourceInput, view: View = "daily"): Forecast {
  if (source !== "rows" && (input.forecast === undefined || input.forecast === null)) throw new SourceError(`The ${source} forecast isn't there: its import hasn't loaded, or its origin isn't allowed.`);
  const { read, needs } = SOURCES[source];
  const forecast = read(input);
  if (!holds(forecast, view)) throw new SourceError(`The ${view} view needs ${needs[view]}.`);
  return forecast;
}
