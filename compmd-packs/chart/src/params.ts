// The params, as the signature in `index.comp.md` declares them (docs/first-components.md, *Charts*).

/** The kinds of chart. A bubble chart is `scatter` with `size`. */
export type ChartType = "bar" | "line" | "area" | "scatter" | "histogram" | "heatmap" | "box" | "pie" | "donut";

/** One record of the data: a row of a CSV, an item of a JSON list. */
export type Row = Record<string, unknown>;

export interface Params {
  type: ChartType;
  rows: Row[];
  x?: string;
  y?: string;
  /** Not `color`, a common param (the box's text colour, spec §9.2), which a component never gets. */
  series?: string;
  stack?: "grouped" | "stacked" | "normalized";
  size?: string;
  value?: string;
  /** A heatmap's colour scale: `log` is Plot's symlog, which takes 0, and leaves the cells of 0 empty. */
  scale: "linear" | "log";
  horizontal: boolean;
  xlabel?: string;
  ylabel?: string;
  legend: "auto" | "none";
  description?: string;
  /** A scheme of Plot's for the series, or a CSS colour for a chart without them. Not `color`, a common param. */
  palette?: string;
  /** Plot's own look: flat, and one series in the text's colour unless `palette` gives one. */
  plain: boolean;
}

/** A chart its params can't draw, with what is missing: the host reports the message, and the reader sees the fallback. */
export class ChartError extends Error {}

/** `field`, or a `ChartError` naming the param a chart of `type` needs. */
export function needed(field: string | undefined, param: string, type: ChartType): string {
  if (field === undefined || field === "") throw new ChartError(`A ${type} chart needs \`${param}\`, the name of a field of its rows.`);
  return field;
}
