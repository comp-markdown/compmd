// How a chart looks unless its use says `plain`: its marks in a palette's colours, bars slimmer than Plot's, with a
// shine from the top and a soft shadow under them. `plain` is Plot's own look: one series in the text's colour, flat.
import * as Plot from "@observablehq/plot";
import { ChartError, type Params } from "./params.ts";

const SVG = "http://www.w3.org/2000/svg";
/** The colour of one series without `palette`: the first of Plot's own scheme for series, as a first series is. */
const DEFAULT_COLOUR = String(Plot.scale({ color: { type: "categorical", domain: ["first"] } }).apply("first"));
/** A soft shadow under a mark, as an SVG `filter` attribute: a strict frame refuses CSS, not attributes. */
const SHADOW = "drop-shadow(0 1px 2px rgb(0 0 0 / 0.25))";
/** The gap between two bars, as a share of a bar's band: Plot's is 0.1. */
const BAR_GAP = 0.3;

/** What a chart's marks are drawn with. */
export interface Look {
  /** The colour of a chart without `series`. */
  colour: string;
  /** The scheme its series' colours come from, when the use names one. */
  scheme?: Plot.ColorScheme;
  /** The `filter` its bars, lines, dots and slices take; none when plain. */
  shadow?: string;
  /** The share of a band between two bars, when it isn't Plot's. */
  barGap?: number;
  /** The width of a line, when it isn't Plot's. */
  lineWidth?: number;
  /** The marks that define the gradients the others use: none when plain. */
  defs: Plot.Markish[];
  /** The fill of a bar's shine, a white gradient over its colour, from the top; none when plain. */
  shine?: string;
  /** The fill of a single area, its colour fading to the bottom; none when plain. */
  fade?: string;
}

/** A scheme and its first colour, when `name` is one of Plot's schemes, categorical or sequential. */
function schemeOf(name: string): { scheme: Plot.ColorScheme; first: string } | undefined {
  // Plot knows its schemes' names, and throws for any other: the cast is checked as Plot reads it.
  const scheme = name as Plot.ColorScheme;
  try {
    return { scheme, first: String(Plot.scale({ color: { type: "categorical", scheme, domain: ["first"] } }).apply("first")) };
  } catch {
    return undefined;
  }
}

let drawn = 0;

/** A `<linearGradient>` from top to bottom with `stops`, each an offset, a colour and an opacity. */
function gradient(id: string, stops: [offset: string, colour: string, opacity: string][]): SVGElement {
  const made = document.createElementNS(SVG, "linearGradient");
  for (const [key, value] of Object.entries({ id, x1: "0", y1: "0", x2: "0", y2: "1" })) made.setAttribute(key, value);
  for (const [offset, colour, opacity] of stops) {
    const stop = document.createElementNS(SVG, "stop");
    stop.setAttribute("offset", offset);
    stop.setAttribute("stop-color", colour);
    stop.setAttribute("stop-opacity", opacity);
    made.append(stop);
  }
  return made;
}

/** A mark of nothing but `<defs>` holding a shine and a fade of `colour`, named after `id`. */
function definitions(id: string, colour: string): Plot.Markish {
  return () => {
    const defs = document.createElementNS(SVG, "defs");
    defs.append(
      gradient(`${id}-shine`, [
        ["0", "white", "0.3"],
        ["0.12", "white", "0.12"],
        ["0.5", "white", "0"],
      ]),
      gradient(`${id}-fade`, [
        ["0", colour, "0.55"],
        ["1", colour, "0.05"],
      ]),
    );
    return defs;
  };
}

/**
 * How `params` asks its chart to look. `palette` is a scheme of Plot's (`tableau10`, `observable10`, `set2`, …) or a
 * CSS colour, which only a chart without `series` can take: its series need a colour each.
 */
export function lookOf({ palette, plain, series }: Pick<Params, "palette" | "plain" | "series">): Look {
  const named = palette === undefined ? undefined : schemeOf(palette);
  if (palette !== undefined && named === undefined && series !== undefined) {
    throw new ChartError(`\`palette\` is a colour, but the chart's \`series\` need one each: name a scheme, such as tableau10 or set2.`);
  }
  const scheme = named?.scheme;
  const colour = palette === undefined ? (plain ? "currentColor" : DEFAULT_COLOUR) : (named?.first ?? palette);
  if (plain) return { colour, scheme, defs: [] };
  const id = `compmd-chart-${String((drawn += 1))}`;
  return { colour, scheme, shadow: SHADOW, barGap: BAR_GAP, lineWidth: 2.5, defs: [definitions(id, colour)], shine: `url(#${id}-shine)`, fade: `url(#${id}-fade)` };
}
