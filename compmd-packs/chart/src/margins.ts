// A chart's margins, which hold its axes: Plot's are for its own 10-pixel text, and a chart's text is the box's, a
// little smaller, so they grow with it. The left one grows too with the longest category down the side, which Plot
// would cut; categories along the bottom too wide for their column are turned 45°, the bottom margin as tall as the
// turned text, so none is cut or drawn over its neighbour.
import type * as Plot from "@observablehq/plot";

/** The size of Plot's own text, which its default margins are for. */
const PLOT_TEXT = 10;

/** Plot's default margins, for its own text. */
const DEFAULTS = { top: 20, right: 20, bottom: 30, left: 40 };

/** About how wide a character of the axes' text is, in ems. */
const CHARACTER = 0.6;

/** The angle turned labels are drawn at, in degrees: up from the left, ending at their tick. */
const TURNED = -45;

/** The categories of a scale: its domain, when it is one of text. */
function categoriesOf(scale: Plot.ScaleOptions | undefined): string[] {
  const domain = scale?.domain;
  return Array.isArray(domain) && domain.every((value) => typeof value === "string") ? domain : [];
}

/** About how wide the longest of `categories` is in text `text` pixels tall. */
const widestOf = (categories: string[], text: number): number => Math.max(0, ...categories.map((category) => category.length)) * text * CHARACTER;

/** A chart's margins, and the angle of its labels along the bottom when they are turned. */
export interface Margins {
  marginTop: number;
  marginRight: number;
  marginBottom: number;
  marginLeft: number;
  /** `-45` when the categories along the bottom are too wide for their columns. */
  xTickRotate?: number;
}

/**
 * The margins of a chart `width` pixels wide whose text is `text` pixels, whose scales are `y` and `x`: Plot's, grown
 * with the text; on the left wide enough for the longest category of `y`; and when the longest category of `x` is
 * wider than its column, those labels turned 45° and the bottom margin as tall as they are then.
 *
 * @example
 * marginsOf(12, { domain: ["Morning", "Midday", "Evening"] }); // { marginTop: 24, marginRight: 24, marginBottom: 36, marginLeft: 80 }
 * marginsOf(12, undefined, { domain: ["base-syntax", "containers"] }, 120).xTickRotate; // -45
 */
export function marginsOf(text: number, y?: Plot.ScaleOptions, x?: Plot.ScaleOptions, width = Infinity): Margins {
  const grown = (margin: number) => Math.round((margin * text) / PLOT_TEXT);
  const margins = {
    marginTop: grown(DEFAULTS.top),
    marginRight: grown(DEFAULTS.right),
    marginBottom: grown(DEFAULTS.bottom),
    // The categories, their ticks, and the axis's title turned up beside them.
    marginLeft: Math.max(grown(DEFAULTS.left), Math.round(widestOf(categoriesOf(y), text) + text * 2.5)),
  };
  const columns = categoriesOf(x);
  const widest = widestOf(columns, text);
  const column = (width - margins.marginLeft - margins.marginRight) / Math.max(1, columns.length);
  if (columns.length === 0 || widest <= column) return margins;
  const across = widest * Math.SQRT1_2;
  return {
    ...margins,
    // The turned text's height and its line's, the tick, and the axis's title under them.
    marginBottom: Math.max(margins.marginBottom, Math.round(across + text * Math.SQRT1_2 + text * 2.5)),
    // The first label reaches left of its column, by as much as it is wide less half the column.
    marginLeft: Math.max(margins.marginLeft, Math.round(across - column / 2)),
    xTickRotate: TURNED,
  };
}
