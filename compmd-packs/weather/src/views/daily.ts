// The daily view: a day a column, its name, an icon for its weather, and its high and low, in a row that wraps.
import type { Day } from "../forecast.ts";
import type { Forecast } from "../sources/index.ts";
import { dayName, degrees } from "../words.ts";
import { element, MUTED, timeElement, weatherIcon } from "./elements.ts";

function dayColumn(document: Document, day: Day, unit: string, lang: string): HTMLElement {
  const column = element(document, "li", "display: flex; flex-direction: column; align-items: center; gap: 0.25em; min-width: 4.5em;");
  const range = element(document, "span", "", `${degrees(day.high, unit, lang)} / `);
  range.append(element(document, "span", MUTED, degrees(day.low, unit, lang)));
  column.append(timeElement(document, day.date, dayName(day.date, lang), "font-weight: 600;"), weatherIcon(document, day.condition, "3.5em"), range);
  return column;
}

/** The first `days` of the forecast's days, all of them without it. */
export function drawDaily(document: Document, forecast: Forecast, lang: string, days?: number): HTMLElement {
  const shown = days === undefined ? forecast.days : forecast.days.slice(0, Math.max(0, Math.floor(days)));
  const row = element(document, "ul", "display: flex; flex-wrap: wrap; gap: 1em; list-style: none; margin: 0; padding: 0;");
  row.append(...shown.map((day) => dayColumn(document, day, forecast.unit, lang)));
  return row;
}
