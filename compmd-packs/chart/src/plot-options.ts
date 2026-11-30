// A chart's params as Observable Plot's options: each param is a Plot channel or option almost one to one (`fill` for
// `series`, `r` for `size`, the stack transform for `stack`, `bin`, `cell`, `box`). Pie and donut are `pie.ts`'s.
import * as Plot from "@observablehq/plot";
import { needed, type Params, type Row } from "./params.ts";

/** What a chart of a kind Plot draws needs from Plot: its marks, its scales' options. */
export type Drawn = Pick<Plot.PlotOptions, "marks" | "x" | "y" | "fx" | "fy" | "color">;

/** `field`'s values in the order the rows first give them: a category axis keeps the data's order (Jan, Feb, Mar). */
export function inOrder(rows: Row[], field: string): unknown[] {
  return [...new Set(rows.map((row) => row[field]))];
}

/** A category axis titled `label`, its values in the data's order. */
const categories = (rows: Row[], field: string, label: string | undefined): Plot.ScaleOptions => ({ label, domain: inOrder(rows, field) });

/** An axis along a line or an area: a field of text as points in the data's order; numbers and dates as Plot scales them. */
const along = (rows: Row[], field: string, label: string | undefined): Plot.ScaleOptions =>
  typeof rows[0]?.[field] === "string" ? { label, type: "point", domain: inOrder(rows, field) } : { label };

/** How bars and areas split into series are drawn: stacked unless the document says otherwise. */
const stackOf = ({ series, stack }: Params): Params["stack"] => (series === undefined ? undefined : (stack ?? "stacked"));

/** The axes' titles: `xlabel` and `ylabel`, or the fields' names. */
const titles = (params: Params, x: string | undefined, y: string | undefined) => ({ x: params.xlabel ?? x, y: params.ylabel ?? y });

function bar(params: Params): Drawn {
  const x = needed(params.x, "x", "bar");
  const y = needed(params.y, "y", "bar");
  const { series, horizontal, rows } = params;
  const title = titles(params, x, y);
  // Across, the categories are down the side and the amounts along the bottom.
  const [category, amount, facet] = horizontal ? (["y", "x", "fy"] as const) : (["x", "y", "fx"] as const);
  const mark = horizontal ? Plot.barX : Plot.barY;
  const zero = horizontal ? Plot.ruleX([0]) : Plot.ruleY([0]);
  if (series !== undefined && stackOf(params) === "grouped") {
    // Side by side: a facet per category, a bar per series in it.
    return {
      marks: [mark(rows, { [facet]: x, [category]: series, [amount]: y, fill: series }), zero],
      [facet]: categories(rows, x, title.x),
      [category]: { axis: null, domain: inOrder(rows, series) },
      [amount]: { label: title.y },
    };
  }
  const channels = { [category]: x, [amount]: y, fill: series ?? "currentColor" };
  const normalized = stackOf(params) === "normalized";
  const stacked = !normalized ? channels : horizontal ? Plot.stackX({ offset: "normalize" }, channels) : Plot.stackY({ offset: "normalize" }, channels);
  return { marks: [mark(rows, stacked), zero], [category]: categories(rows, x, title.x), [amount]: { label: title.y } };
}

function line(params: Params): Drawn {
  const x = needed(params.x, "x", "line");
  const y = needed(params.y, "y", "line");
  const title = titles(params, x, y);
  return { marks: [Plot.lineY(params.rows, { x, y, stroke: params.series ?? "currentColor" })], x: along(params.rows, x, title.x), y: { label: title.y } };
}

function area(params: Params): Drawn {
  const x = needed(params.x, "x", "area");
  const y = needed(params.y, "y", "area");
  const { series, rows } = params;
  const title = titles(params, x, y);
  const fill = series ?? "currentColor";
  const scales = { x: along(rows, x, title.x), y: { label: title.y } };
  // Grouped, each series from zero, seen through the others.
  if (stackOf(params) === "grouped") return { marks: [Plot.areaY(rows, { x, y1: 0, y2: y, fill, fillOpacity: 0.4 }), Plot.ruleY([0])], ...scales };
  const channels = { x, y, fill };
  const stacked = stackOf(params) === "normalized" ? Plot.stackY({ offset: "normalize" }, channels) : channels;
  return { marks: [Plot.areaY(rows, stacked), Plot.ruleY([0])], ...scales };
}

function scatter(params: Params): Drawn {
  const x = needed(params.x, "x", "scatter");
  const y = needed(params.y, "y", "scatter");
  const { series, size } = params;
  const title = titles(params, x, y);
  const dots = Plot.dot(params.rows, { x, y, r: size, fill: series ?? "currentColor", fillOpacity: size === undefined ? 1 : 0.6 });
  return { marks: [dots], x: { label: title.x }, y: { label: title.y } };
}

function histogram(params: Params): Drawn {
  const x = needed(params.x, "x", "histogram");
  const fill = params.series ?? "currentColor";
  return {
    marks: [Plot.rectY(params.rows, Plot.binX<Plot.RectYOptions>({ y: "count" }, { x, fill })), Plot.ruleY([0])],
    x: { label: params.xlabel ?? x },
    y: { label: params.ylabel ?? "Count" },
  };
}

function heatmap(params: Params): Drawn {
  const x = needed(params.x, "x", "heatmap");
  const y = needed(params.y, "y", "heatmap");
  const value = needed(params.value, "value", "heatmap");
  const { rows } = params;
  const title = titles(params, x, y);
  return {
    marks: [Plot.cell(rows, { x, y, fill: value, inset: 0.5 })],
    x: categories(rows, x, title.x),
    y: categories(rows, y, title.y),
    color: { legend: params.legend === "auto", label: value, scheme: "ylgnbu" },
  };
}

function box(params: Params): Drawn {
  const y = needed(params.y, "y", "box");
  const { x, horizontal, rows } = params;
  const title = titles(params, x, y);
  const grouping = x === undefined ? { label: title.x } : categories(rows, x, title.x);
  if (horizontal) return { marks: [Plot.boxX(rows, { x: y, y: x })], x: { label: title.y }, y: grouping };
  return { marks: [Plot.boxY(rows, { x, y })], x: grouping, y: { label: title.y } };
}

const KINDS = { bar, line, area, scatter, histogram, heatmap, box } satisfies Partial<Record<Params["type"], (params: Params) => Drawn>>;

/**
 * Plot's options for a chart of any kind but `pie` and `donut`: its marks, and its scales, titled, categories in the
 * data's order, with the legend `series` asks for. Throws a `ChartError` naming a field the kind needs and the use
 * doesn't give.
 *
 * @example
 * Plot.plot({ ...drawnBy({ type: "bar", rows, x: "month", y: "amount", horizontal: false, legend: "auto" }), width, height });
 */
export function drawnBy(params: Params): Drawn {
  const drawn = KINDS[params.type as keyof typeof KINDS](params);
  const { series } = params;
  if (series === undefined || params.type === "heatmap") return drawn;
  return { ...drawn, color: { legend: params.legend === "auto", domain: inOrder(params.rows, series), label: series } };
}
