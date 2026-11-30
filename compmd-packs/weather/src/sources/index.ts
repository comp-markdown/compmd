// The sources a forecast can come from, each turning its data into days: rows of any source, or a weather service's
// response as a document imports it. A new source is a new file here and its line in `SOURCES`.
import { fromBrightSky } from "./bright-sky.ts";
import { fromNws } from "./nws.ts";
import { fromOpenMeteo } from "./open-meteo.ts";
import { fromRows, type Fields } from "./rows.ts";
import { SourceError, type Forecast } from "./source.ts";

export type { Forecast } from "./source.ts";
export { SourceError };

/** The names a use gives `source`. */
export type SourceName = "rows" | "open-meteo" | "nws" | "bright-sky";

/** What a source reads: the use's rows and their fields, or a service's response. */
export interface SourceInput extends Fields {
  rows?: unknown;
  forecast?: unknown;
  unit: string;
}

const SOURCES: Record<SourceName, (input: SourceInput) => Forecast> = {
  rows: ({ rows, unit, ...fields }) => fromRows(rows, fields, unit),
  "open-meteo": ({ forecast }) => fromOpenMeteo(forecast),
  nws: ({ forecast }) => fromNws(forecast),
  "bright-sky": ({ forecast }) => fromBrightSky(forecast),
};

/**
 * The forecast `source` reads from `input`, the first `days` of its days when given. Throws a `SourceError` when a
 * service's forecast isn't there yet (its import not loaded, or its origin not allowed): the fallback shows meanwhile.
 */
export function forecastFrom(source: SourceName, input: SourceInput, days?: number): Forecast {
  if (source !== "rows" && (input.forecast === undefined || input.forecast === null)) throw new SourceError(`The ${source} forecast isn't there: its import hasn't loaded, or its origin isn't allowed.`);
  const forecast = SOURCES[source](input);
  return days === undefined ? forecast : { ...forecast, days: forecast.days.slice(0, Math.max(0, Math.floor(days))) };
}
