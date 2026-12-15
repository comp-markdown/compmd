// A chart's params as Observable Plot's options: each param is a Plot channel or option almost one to one (`fill` for
// `series`, `r` for `size`, the stack transform for `stack`, `bin`, `cell`, `box`), drawn in the look `look.ts` gives.
// Pie and donut are `pie.ts`'s.
import * as Plot from "@observablehq/plot";
import { lookOf, type Look } from "./look.ts";
import { needed, type Params, type Row } from "./params.ts";

/** What a chart of a kind Plot draws needs from Plot: its marks, its scales' options. */
export type PlotMarks = Pick<Plot.PlotOptions, "marks" | "x" | "y" | "fx" | "fy" | "color">;

/** `field`'s values in the order the rows first give them: a category axis keeps the data's order (Jan, Feb, Mar). */
export function inOrder(rows: Row[], field: string): unknown[] {
  return [...new Set(rows.map((row) => row[field]))];
}

/** A category axis titled `label`, its values in the data's order, with `padding` between its bands when given. */
const categories = (rows: Row[], field: string, label: string | undefined, padding?: number): Plot.ScaleOptions =>
  padding === undefined ? { label, domain: inOrder(rows, field) } : { label, domain: inOrder(rows, field), padding };

/** An axis along a line or an area: a field of text as points in the data's order; numbers and dates as Plot scales them. */
const along = (rows: Row[], field: string, label: string | undefined): Plot.ScaleOptions =>
  typeof rows[0]?.[field] === "string" ? { label, type: "point", domain: inOrder(rows, field) } : { label };

/** How bars and areas split into series are drawn: stacked unless the document says otherwise. */
const stackOf = ({ series, stack }: Params): Params["stack"] => (series === undefined ? undefined : (stack ?? "stacked"));

/** The axes' titles: `xlabel` and `ylabel`, or the fields' names. */
const titles = (params: Params, x: string | undefined, y: string | undefined) => ({ x: params.xlabel ?? x, y: params.ylabel ?? y });

/**
 * Bars drawn by `draw` from `channels` (its fill a series or a colour), with their shadow, and their shine over them:
 * the same bars again, filled with the shine, in the same stacking order (`z`).
 */
function shiny(look: Look, series: string | undefined, draw: (channels: Record<string, unknown>) => Plot.Markish, channels: Record<string, unknown>): Plot.Markish[] {
  const bars = draw({ ...channels, imageFilter: look.shadow });
  if (look.shine === undefined) return [bars];
  // Only a sheen: a screen reader reads the bars once.
  return [bars, draw({ ...channels, fill: look.shine, z: series, ariaLabel: "shine", ariaHidden: true })];
}

function bar(params: Params, look: Look): PlotMarks {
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
    const channels = { [facet]: x, [category]: series, [amount]: y, fill: series };
    return {
      marks: [...look.defs, ...shiny(look, series, (options) => mark(rows, options), channels), zero],
      [facet]: categories(rows, x, title.x, look.barGap),
      [category]: { axis: null, domain: inOrder(rows, series) },
      [amount]: { label: title.y },
    };
  }
  const normalized = stackOf(params) === "normalized";
  const stack = horizontal ? Plot.stackX : Plot.stackY;
  const draw = (options: Record<string, unknown>) => mark(rows, normalized ? stack({ offset: "normalize" }, options) : options);
  return {
    marks: [...look.defs, ...shiny(look, series, draw, { [category]: x, [amount]: y, fill: series ?? look.colour }), zero],
    [category]: categories(rows, x, title.x, look.barGap),
    [amount]: { label: title.y },
  };
}

function line(params: Params, look: Look): PlotMarks {
  const x = needed(params.x, "x", "line");
  const y = needed(params.y, "y", "line");
  const title = titles(params, x, y);
  const lines = Plot.lineY(params.rows, { x, y, stroke: params.series ?? look.colour, strokeWidth: look.lineWidth, imageFilter: look.shadow });
  return { marks: [lines], x: along(params.rows, x, title.x), y: { label: title.y } };
}

function area(params: Params, look: Look): PlotMarks {
  const x = needed(params.x, "x", "area");
  const y = needed(params.y, "y", "area");
  const { series, rows } = params;
  const title = titles(params, x, y);
  const scales = { x: along(rows, x, title.x), y: { label: title.y } };
  // One area: its colour fading to the bottom, under a line along its top.
  if (series === undefined) {
    const top = look.fade === undefined ? [] : [Plot.lineY(rows, { x, y, stroke: look.colour, strokeWidth: look.lineWidth, imageFilter: look.shadow })];
    return { marks: [...look.defs, Plot.areaY(rows, { x, y, fill: look.fade ?? look.colour }), ...top, Plot.ruleY([0])], ...scales };
  }
  // Grouped, each series from zero, seen through the others.
  if (stackOf(params) === "grouped") return { marks: [Plot.areaY(rows, { x, y1: 0, y2: y, fill: series, fillOpacity: 0.4 }), Plot.ruleY([0])], ...scales };
  const channels = { x, y, fill: series, imageFilter: look.shadow };
  const stacked = stackOf(params) === "normalized" ? Plot.stackY({ offset: "normalize" }, channels) : channels;
  return { marks: [Plot.areaY(rows, stacked), Plot.ruleY([0])], ...scales };
}

function scatter(params: Params, look: Look): PlotMarks {
  const x = needed(params.x, "x", "scatter");
  const y = needed(params.y, "y", "scatter");
  const { series, size } = params;
  const title = titles(params, x, y);
  const dots = Plot.dot(params.rows, { x, y, r: size, fill: series ?? look.colour, fillOpacity: size === undefined ? 1 : 0.6, imageFilter: look.shadow });
  return { marks: [dots], x: { label: title.x }, y: { label: title.y } };
}

function histogram(params: Params, look: Look): PlotMarks {
  const x = needed(params.x, "x", "histogram");
  const { series, rows } = params;
  // Bars apart, as a bar chart's are: Plot's histogram bars touch.
  const inset = look.barGap === undefined ? undefined : 1.5;
  const draw = (options: Record<string, unknown>) => Plot.rectY(rows, Plot.binX<Plot.RectYOptions>({ y: "count" }, { x, inset, ...options }));
  return {
    marks: [...look.defs, ...shiny(look, series, draw, { fill: series ?? look.colour }), Plot.ruleY([0])],
    x: { label: params.xlabel ?? x },
    y: { label: params.ylabel ?? "Count" },
  };
}

function heatmap(params: Params): PlotMarks {
  const x = needed(params.x, "x", "heatmap");
  const y = needed(params.y, "y", "heatmap");
  const value = needed(params.value, "value", "heatmap");
  const { rows } = params;
  const title = titles(params, x, y);
  const log = params.scale === "log";
  // On a log scale a few cases stand out from none: a cell of 0 is left out, the background showing through it. The
  // axes keep every category, from all the rows.
  const cells = log ? rows.filter((row) => row[value] !== 0) : rows;
  return {
    marks: [Plot.cell(cells, { x, y, fill: value, inset: 0.5 })],
    x: categories(rows, x, title.x),
    y: categories(rows, y, title.y),
    // The legend's ramp inset, so the label of a tick at either end is whole.
    color: { legend: params.legend === "auto", label: value, scheme: "ylgnbu", marginLeft: 12, marginRight: 12, ...(log ? { type: "symlog" } : {}) },
  };
}

function box(params: Params, look: Look): PlotMarks {
  const y = needed(params.y, "y", "box");
  const { x, horizontal, rows } = params;
  const title = titles(params, x, y);
  const grouping = x === undefined ? { label: title.x } : categories(rows, x, title.x);
  // Plot's box is grey: plain keeps it; otherwise in the chart's colour.
  const fill = params.plain && params.palette === undefined ? undefined : look.colour;
  if (horizontal) return { marks: [Plot.boxX(rows, { x: y, y: x, fill })], x: { label: title.y }, y: grouping };
  return { marks: [Plot.boxY(rows, { x, y, fill })], x: grouping, y: { label: title.y } };
}

const KINDS = { bar, line, area, scatter, histogram, heatmap, box } satisfies Partial<Record<Params["type"], (params: Params, look: Look) => PlotMarks>>;

/**
 * Plot's options for a chart of any kind but `pie` and `donut`: its marks, in the look its use asks for (`look.ts`),
 * and its scales, titled, categories in the data's order, with the legend `series` asks for. Throws a `ChartError`
 * naming a field the kind needs and the use doesn't give, or a `palette` it can't take.
 *
 * @example
 * Plot.plot({ ...drawnBy({ type: "bar", rows, x: "month", y: "amount", horizontal: false, legend: "auto" }), width, height });
 */
export function drawnBy(params: Params): PlotMarks {
  const look = lookOf(params);
  const drawn = KINDS[params.type as keyof typeof KINDS](params, look);
  const { series } = params;
  if (series === undefined || params.type === "heatmap") return drawn;
  const scheme = look.scheme === undefined ? {} : { scheme: look.scheme };
  return { ...drawn, color: { legend: params.legend === "auto", domain: inOrder(params.rows, series), label: series, ...scheme } };
}
