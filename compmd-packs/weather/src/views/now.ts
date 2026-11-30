// The now view, small: an icon for the weather now, the temperature now, and today's high and low under it.
import type { Forecast } from "../sources/index.ts";
import { degrees } from "../words.ts";
import { element, MUTED, weatherIcon } from "./elements.ts";

/** Today's high and low, `7°C / 2°C`, from the forecast's first day; nothing when it has none. */
export function todayRange(document: Document, forecast: Forecast, lang: string): HTMLElement | undefined {
  const today = forecast.days[0];
  if (!today || (today.high === undefined && today.low === undefined)) return undefined;
  const range = element(document, "span", MUTED, `${degrees(today.high, forecast.unit, lang)} / ${degrees(today.low, forecast.unit, lang)}`);
  return range;
}

/** The weather now, small. */
export function drawNow(document: Document, forecast: Forecast, lang: string): HTMLElement {
  const now = forecast.now ?? {};
  const box = element(document, "div", "display: inline-flex; align-items: center; gap: 0.5em;");
  const text = element(document, "div", "display: flex; flex-direction: column; line-height: 1.2;");
  text.append(element(document, "span", "font-size: 1.6em; font-weight: 600;", degrees(now.temperature, forecast.unit, lang)));
  const range = todayRange(document, forecast, lang);
  if (range) text.append(range);
  box.append(weatherIcon(document, now.condition, "3em", now.night), text);
  return box;
}
