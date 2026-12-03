// Pie and donut charts, which Plot lacks: d3-shape's `pie` and `arc`, already in Plot's bundle, coloured by Plot's own
// categorical scale so a pie's colours and legend match the other charts'.
import * as Plot from "@observablehq/plot";
import { arc, pie } from "d3-shape";
import { lookOf } from "./look.ts";
import { needed, type Params, type Row } from "./params.ts";

const SVG = "http://www.w3.org/2000/svg";
/** The room a legend takes above the pie when its swatches fit on one line; on more, the pie scales into what is left. */
const LEGEND = 40;

/** A slice: a category and its total. */
export type Slice = [category: string, total: number];

/** A category as its slice's name: text as it is, a number as written, a record or a list as JSON, nothing as empty. */
function nameOf(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

/**
 * The slices of `rows`: the sum of `value` for each `category`, in the order each category first appears. A value that
 * isn't a number, or is below zero, counts as nothing.
 */
export function slicesOf(rows: Row[], category: string, value: string): Slice[] {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const amount = Number(row[value]);
    const name = nameOf(row[category]);
    totals.set(name, (totals.get(name) ?? 0) + (Number.isFinite(amount) && amount > 0 ? amount : 0));
  }
  return [...totals];
}

/** The fields a pie reads: its categories (`series`, or `x`) and its amounts (`value`, or `y`). */
export function fieldsOf(params: Params): { category: string; value: string } {
  return { category: needed(params.series ?? params.x, "series", params.type), value: needed(params.value ?? params.y, "value", params.type) };
}

function element(name: string, attributes: Record<string, string>): SVGElement {
  const made = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) made.setAttribute(key, value);
  return made;
}

/**
 * A pie, or a donut with a hole half its radius, `width` by `height`, its slices coloured as Plot colours categories,
 * each with its category and total as its title; with its legend above it when `legend` is `auto`.
 */
export function drawPie(params: Params, width: number, boxHeight: number): Element {
  const { category, value } = fieldsOf(params);
  const slices = slicesOf(params.rows, category, value);
  const legended = params.legend === "auto" && slices.length > 0;
  const height = Math.max(0, legended ? boxHeight - LEGEND : boxHeight);
  const look = lookOf({ palette: params.palette, plain: params.plain, series: category });
  const colours: Plot.ScaleOptions = { type: "categorical", domain: slices.map(([name]) => name), ...(look.scheme === undefined ? {} : { scheme: look.scheme }) };
  const colour = Plot.scale({ color: colours });
  const radius = Math.max(0, Math.min(width, height) / 2 - 4);
  const path = arc<{ startAngle: number; endAngle: number; padAngle: number }>()
    .innerRadius(params.type === "donut" ? radius / 2 : 0)
    .outerRadius(radius);
  const drawing = element("svg", { viewBox: `${String(-width / 2)} ${String(-height / 2)} ${String(width)} ${String(height)}`, width: String(width), height: String(height) });
  // The slices in a group of their own, which takes the shadow: each slice's would fall on its neighbours.
  const group = element("g", look.shadow === undefined ? {} : { filter: look.shadow });
  drawing.append(group);
  for (const slice of pie<Slice>().value(([, total]) => total).sort(null)(slices)) {
    const [name, total] = slice.data;
    const shape = element("path", { d: path(slice) ?? "", fill: String(colour.apply(name)), stroke: "var(--plot-background, white)", "stroke-width": "1" });
    const title = element("title", {});
    title.textContent = `${name}: ${String(total)}`;
    shape.append(title);
    group.append(shape);
  }
  if (!legended) return drawing;
  // The legend takes the lines it needs, which a narrow box wraps it onto, and the pie scales into what is left.
  const figure = document.createElement("div");
  figure.style.cssText = "display: flex; flex-direction: column; height: 100%;";
  drawing.style.cssText = "flex: 1 1 0; min-height: 0; width: 100%;";
  const legend = Plot.legend({ color: colours });
  figure.append(legend, drawing);
  return figure;
}
