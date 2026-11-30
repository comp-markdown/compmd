// The today view, large: a large icon for the weather now beside the temperature now and today's high and low, and its
// details under them, each an icon, a label in the box's language and its value: feels like, wind (its speed, and an
// arrow the way it blows), humidity, the chance of rain, sunrise and sunset. A detail the source doesn't give is left
// out.
import { DETAIL_ICONS } from "../icons.ts";
import type { Forecast } from "../sources/index.ts";
import { clockOf, degrees, labelsFor, percent, speedOf } from "../words.ts";
import { element, iconElement, MUTED, weatherIcon } from "./elements.ts";
import { todayRange } from "./now.ts";

/** A detail: its icon, its label, its value; an extra element after the value, as the wind's arrow. */
function detail(document: Document, icon: string, label: string, value: string, extra?: HTMLElement): HTMLElement {
  const item = element(document, "div", "display: flex; align-items: center; gap: 0.4em;");
  const text = element(document, "div", "display: flex; flex-direction: column; line-height: 1.25;");
  text.append(element(document, "span", `font-size: 0.8em; ${MUTED}`, label));
  const shown = element(document, "span", "font-weight: 600;", value);
  if (extra) shown.append(extra);
  text.append(shown);
  item.append(iconElement(document, icon, "2.25em"), text);
  return item;
}

/** An arrow the way a wind from `from` degrees blows, decorative: the speed beside it is what a reader needs. */
function windArrow(document: Document, from: number): HTMLElement {
  const arrow = element(document, "span", `display: inline-block; margin-inline-start: 0.3em; transform: rotate(${String((from + 180) % 360)}deg);`, "↑");
  arrow.setAttribute("aria-hidden", "true");
  return arrow;
}

/** Today's weather, large. */
export function drawToday(document: Document, forecast: Forecast, lang: string): HTMLElement {
  const now = forecast.now ?? {};
  const labels = labelsFor(lang);
  const box = element(document, "div", "display: flex; flex-direction: column; gap: 1em;");
  const head = element(document, "div", "display: flex; align-items: center; gap: 1em; flex-wrap: wrap;");
  const text = element(document, "div", "display: flex; flex-direction: column; line-height: 1.15;");
  text.append(element(document, "span", "font-size: 3em; font-weight: 600;", degrees(now.temperature, forecast.unit, lang)));
  const range = todayRange(document, forecast, lang);
  if (range) text.append(range);
  head.append(weatherIcon(document, now.condition, "7em", now.night), text);
  const details = element(document, "div", "display: grid; grid-template-columns: repeat(auto-fill, minmax(10em, 1fr)); gap: 0.75em 1.25em;");
  if (now.feelsLike !== undefined) details.append(detail(document, DETAIL_ICONS.feelsLike, labels.feelsLike, degrees(now.feelsLike, forecast.unit, lang)));
  if (now.windSpeed !== undefined) details.append(detail(document, DETAIL_ICONS.wind, labels.wind, speedOf(now.windSpeed, forecast.windUnit, lang), now.windDirection === undefined ? undefined : windArrow(document, now.windDirection)));
  if (now.humidity !== undefined) details.append(detail(document, DETAIL_ICONS.humidity, labels.humidity, percent(now.humidity, lang)));
  if (now.rainChance !== undefined) details.append(detail(document, DETAIL_ICONS.rainChance, labels.rainChance, percent(now.rainChance, lang)));
  if (now.sunrise !== undefined) details.append(detail(document, DETAIL_ICONS.sunrise, labels.sunrise, clockOf(now.sunrise, lang, true)));
  if (now.sunset !== undefined) details.append(detail(document, DETAIL_ICONS.sunset, labels.sunset, clockOf(now.sunset, lang, true)));
  box.append(head);
  if (details.childElementCount > 0) box.append(details);
  return box;
}
