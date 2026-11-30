// The hourly view: an hour a column from the hour of the weather now (or the first), its clock, an icon for its weather
// by day or night, its temperature, and its chance of rain when there is one, in a strip that scrolls sideways.
import type { Hour } from "../forecast.ts";
import type { Forecast } from "../sources/index.ts";
import { clockOf, degrees, percent } from "../words.ts";
import { element, MUTED, timeElement, weatherIcon } from "./elements.ts";

/** The hour a time is in, as its source writes it: `2026-12-01T13`. */
const hourKey = (time: string): string => time.slice(0, 13);

/** The `count` hours from the one the weather now is in, or from the first when the forecast has no time now. */
export function hoursFrom(forecast: Forecast, count: number): Hour[] {
  const now = forecast.now?.time;
  const start = now === undefined ? 0 : Math.max(0, forecast.hours.findIndex((hour) => hourKey(hour.time) === hourKey(now)));
  return forecast.hours.slice(start, start + Math.max(1, Math.floor(count)));
}

function hourColumn(document: Document, hour: Hour, unit: string, lang: string): HTMLElement {
  const column = element(document, "li", "display: flex; flex-direction: column; align-items: center; gap: 0.2em; min-width: 3.5em; flex: none;");
  column.append(timeElement(document, hour.time, clockOf(hour.time, lang), `font-size: 0.85em; ${MUTED}`), weatherIcon(document, hour.condition, "2.5em", hour.night), element(document, "span", "font-weight: 600;", degrees(hour.temperature, unit, lang)));
  if (hour.rainChance !== undefined && hour.rainChance > 0) column.append(element(document, "span", `font-size: 0.8em; ${MUTED}`, percent(hour.rainChance, lang)));
  return column;
}

/** The forecast's next `hours` hours. */
export function drawHourly(document: Document, forecast: Forecast, lang: string, hours: number): HTMLElement {
  const strip = element(document, "ul", "display: flex; gap: 0.75em; list-style: none; margin: 0; padding: 0 0 0.25em; overflow-x: auto;");
  strip.append(...hoursFrom(forecast, hours).map((hour) => hourColumn(document, hour, forecast.unit, lang)));
  return strip;
}
