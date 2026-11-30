// `weather`: a forecast the document imports from Open-Meteo (docs/first-components.md, *Weather*), a day a column:
// its name in the box's language, an icon for its weather, and its high and low. Text, so it flows and prints; styled
// through the CSSOM, which a strict frame allows. Open-Meteo's data is CC BY 4.0, so the forecast credits it.
import { component, type Context } from "@compmd/pack/component";
import { forecastOf, type Day } from "./forecast.ts";
import { dataUrlOf, iconOf } from "./icons.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  forecast: unknown;
  days?: number;
}

/** An element of `document` with its styles set through the CSSOM, and its text. */
function element<K extends keyof HTMLElementTagNameMap>(document: Document, name: K, css: string, text?: string): HTMLElementTagNameMap[K] {
  const made = document.createElement(name);
  made.style.cssText = css;
  if (text !== undefined) made.textContent = text;
  return made;
}

/** A day's name, as its language writes a weekday short: `Mon`, `lun.`. */
export function dayName(date: string, lang: string): string {
  const day = new Date(`${date}T12:00:00Z`);
  return Number.isNaN(day.getTime()) ? date : new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(day);
}

/** A temperature as its language writes a whole number, with its unit: `12°C`, `−3°C`. */
export function degrees(value: number | undefined, unit: string, lang: string): string {
  return value === undefined ? "–" : `${new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(value)}${unit}`;
}

function dayOf(document: Document, day: Day, unit: string, lang: string): HTMLElement {
  const column = element(document, "li", "display: flex; flex-direction: column; align-items: center; gap: 0.25em; min-width: 4.5em;");
  const icon = element(document, "img", "width: 3.5em; height: 3.5em;");
  icon.src = dataUrlOf(iconOf(day.code));
  // The day's text says what a reader needs; the icon adds nothing a screen reader should read.
  icon.alt = "";
  const time = element(document, "time", "font-weight: 600;", dayName(day.date, lang));
  time.dateTime = day.date;
  const range = element(document, "span", "", `${degrees(day.high, unit, lang)} / `);
  range.append(element(document, "span", "opacity: 0.7;", degrees(day.low, unit, lang)));
  column.append(time, icon, range);
  return column;
}

/** The forecast `params` give, in `lang`: its days in a row that wraps, and the credit under them. */
export function drawForecast(document: Document, params: Params, lang: string): HTMLElement {
  const { days, unit } = forecastOf(params.forecast, params.days);
  const drawn = element(document, "div", "display: flex; flex-direction: column; gap: 0.5em;");
  const row = element(document, "ul", "display: flex; flex-wrap: wrap; gap: 1em; list-style: none; margin: 0; padding: 0;");
  row.append(...days.map((day) => dayOf(document, day, unit, lang)));
  const credit = element(document, "a", "font-size: 0.75em; opacity: 0.7; color: inherit; align-self: flex-end;", "Open-Meteo");
  credit.href = "https://open-meteo.com/";
  drawn.append(row, credit);
  return drawn;
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export default component<Params>((target, context: Context<Params>) => {
  const draw = (params: Params) => {
    try {
      const drawn = drawForecast(target.ownerDocument, params, context.lang);
      drawn.setAttribute("aria-label", context.fallback.text);
      drawn.setAttribute("role", "group");
      target.replaceChildren(drawn);
    } catch (error) {
      context.fail(messageOf(error));
    }
  };
  draw(context.params);
  return {
    update: draw,
    destroy: () => {
      target.replaceChildren();
    },
  };
});
