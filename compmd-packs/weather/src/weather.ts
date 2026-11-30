// `weather` (docs/first-components.md, *Weather*): the weather in one of four views (`view`): now, small; today,
// large, with its details; a day a column; an hour a column. Its data is rows of any source, or a weather service's
// response as the document imports it, which its adapter reads (`sources/`). Text in the box's language, so it flows
// and prints; its look the host's theme's. Crediting the data's source is the document's, in its own text.
import { component, type Context } from "@compmd/pack/component";
import { forecastFrom, type SourceName, type View } from "./sources/index.ts";
import { drawDaily } from "./views/daily.ts";
import { drawHourly } from "./views/hourly.ts";
import { drawNow } from "./views/now.ts";
import { drawToday } from "./views/today.ts";

export { clockOf, dayName, degrees } from "./words.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  view: View;
  source: SourceName;
  rows?: unknown;
  forecast?: unknown;
  date: string;
  condition: string;
  high: string;
  low: string;
  time: string;
  temperature: string;
  unit: string;
  days?: number;
  hours: number;
}

/** The weather `params` give, in `lang`, in their view. Throws a `SourceError` for data its source can't read. */
export function drawWeather(document: Document, params: Params, lang: string): HTMLElement {
  const forecast = forecastFrom(params.source, params, params.view);
  switch (params.view) {
    case "now":
      return drawNow(document, forecast, lang);
    case "today":
      return drawToday(document, forecast, lang);
    case "hourly":
      return drawHourly(document, forecast, lang, params.hours);
    default:
      return drawDaily(document, forecast, lang, params.days);
  }
}

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

export default component<Params>((target, context: Context<Params>) => {
  const draw = (params: Params) => {
    try {
      const drawn = drawWeather(target.ownerDocument, params, context.lang);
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
