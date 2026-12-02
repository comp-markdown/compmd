// A chart's margins, which hold its axes: Plot's are for its own 10-pixel text, and a chart's text is the box's, a
// little smaller, so they grow with it; the left one grows too with the longest category down the side, which Plot
// would cut.
import type * as Plot from "@observablehq/plot";

/** The size of Plot's own text, which its default margins are for. */
const PLOT_TEXT = 10;

/** Plot's default margins, for its own text. */
const DEFAULTS = { top: 20, right: 20, bottom: 30, left: 40 };

/** About how wide a character of the axes' text is, in ems. */
const CHARACTER = 0.6;

/** The categories down the side of a chart: its `y` scale's domain, when it is one of text. */
function categoriesOf(y: Plot.ScaleOptions | undefined): string[] {
  const domain = y?.domain;
  return Array.isArray(domain) && domain.every((value) => typeof value === "string") ? (domain as string[]) : [];
}

/**
 * The margins of a chart whose text is `text` pixels, whose `y` scale is `y`: Plot's, grown with the text, and on the
 * left wide enough for the longest category of `y`.
 *
 * @example
 * marginsOf(12, { domain: ["Morning", "Midday", "Evening"] }); // { marginTop: 24, marginRight: 24, marginBottom: 36, marginLeft: 80 }
 */
export function marginsOf(text: number, y?: Plot.ScaleOptions): Pick<Plot.PlotOptions, "marginTop" | "marginRight" | "marginBottom" | "marginLeft"> {
  const grown = (margin: number) => Math.round((margin * text) / PLOT_TEXT);
  const longest = Math.max(0, ...categoriesOf(y).map((category) => category.length));
  return {
    marginTop: grown(DEFAULTS.top),
    marginRight: grown(DEFAULTS.right),
    marginBottom: grown(DEFAULTS.bottom),
    // The categories, their ticks, and the axis's title turned up beside them.
    marginLeft: Math.max(grown(DEFAULTS.left), Math.round(longest * text * CHARACTER + text * 2.5)),
  };
}
