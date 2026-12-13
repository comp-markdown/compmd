// Writes the gallery: each chart charton's JSON spec draws, as `gallery/<name>.json` (which the draw crate's test draws
// natively) and as a ```charton block in `demo.comp.md`. Run: node spikes/charton-chart/gallery.mjs
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

/** A number from `seed`, the same on every run: 0 up to 1. */
const noise = (seed) => {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};
const round = (value, places = 1) => Math.round(value * 10 ** places) / 10 ** places;

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
const regions = ["North", "South", "East"];
const sales = months.flatMap((month, i) => regions.map((region, j) => ({ month, region, amount: round(40 + 12 * i + 18 * j + 15 * noise(i * 3 + j + 1), 0) })));
const salesOf = (region) => sales.filter((row) => row.region === region);
const monthly = months.map((month, i) => ({ month, amount: round(60 + 9 * i + 20 * noise(i + 7), 0) }));

const modes = ["walk", "bike", "bus", "car", "train"];
const centres = { walk: 18, bike: 22, bus: 38, car: 30, train: 45 };
const commutes = modes.flatMap((mode, j) => Array.from({ length: 24 }, (_, i) => ({ mode, minutes: round(centres[mode] + 14 * (noise(j * 100 + i + 1) + noise(j * 100 + i + 51) - 1), 0) })));
const twoModes = commutes.filter((row) => row.mode === "bus" || row.mode === "train");

const cities = Array.from({ length: 30 }, (_, i) => {
  const area = round(50 + 900 * noise(i + 11), 0);
  return { city: `City ${String(i + 1)}`, area, population: round(area * (1.2 + 2 * noise(i + 31)), 0), parks: round(2 + 40 * noise(i + 61), 0), continent: ["Europe", "Asia", "Americas"][i % 3] };
});

const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const times = ["Morning", "Noon", "Afternoon", "Evening", "Night"];
const visits = days.flatMap((day, i) => times.map((time, j) => ({ day, time, visits: round(20 + 60 * noise(i * 5 + j + 3) + (i >= 5 ? 30 : 0), 0) })));

const points2d = Array.from({ length: 160 }, (_, i) => {
  const cluster = i % 2;
  return { x: round(cluster * 4 + 2 * (noise(i + 1) + noise(i + 401) - 1) * 1.5, 2), y: round(cluster * 3 + 2 * (noise(i + 201) + noise(i + 601) - 1) * 1.5, 2) };
});
const surface = Array.from({ length: 21 }, (_, i) => Array.from({ length: 21 }, (_, j) => {
  const x = (i - 10) / 3;
  const y = (j - 10) / 3;
  return { x: round(x, 2), y: round(y, 2), z: round(Math.exp(-((x - 1) ** 2 + y ** 2)) + 0.8 * Math.exp(-((x + 1.5) ** 2 + (y - 1) ** 2) / 0.6), 3) };
})).flat();

const scores = ["A", "B", "C", "D", "E"].map((team, i) => ({ team, mean: round(50 + 8 * i + 10 * noise(i + 5), 1), low: 0, high: 0 })).map((row, i) => ({ ...row, low: round(row.mean - 4 - 4 * noise(i + 9), 1), high: round(row.mean + 4 + 4 * noise(i + 19), 1) }));
const before = ["Rent", "Food", "Travel", "Books", "Games"].map((item, i) => ({ item, y2024: round(20 + 30 * noise(i + 2), 0), y2025: round(20 + 30 * noise(i + 42), 0) }));
const ranks = ["Ada", "Ben", "Cy", "Dee"].flatMap((name, j) => [2021, 2022, 2023, 2024, 2025].map((year, i) => ({ name, year: String(year), score: round(50 + 30 * noise(j * 10 + i + 1), 0) })));
const prices = Array.from({ length: 12 }, (_, i) => {
  const open = round(100 + 10 * Math.sin(i / 2) + 5 * noise(i + 1), 1);
  const close = round(open + 8 * (noise(i + 21) - 0.5), 1);
  return { day: `D${String(i + 1).padStart(2, "0")}`, open, close, low: round(Math.min(open, close) - 3 * noise(i + 41), 1), high: round(Math.max(open, close) + 3 * noise(i + 61), 1), move: close >= open ? "up" : "down" };
});
const shares = [
  { browser: "Chrome", share: 62 },
  { browser: "Safari", share: 20 },
  { browser: "Edge", share: 6 },
  { browser: "Firefox", share: 4 },
  { browser: "Other", share: 8 },
];
const winds = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"].map((direction, i) => ({ direction, days: round(5 + 25 * noise(i + 70), 0) }));
const shapes = [
  ...[[0, 0], [2, 0], [1, 1.7]].map(([x, y]) => ({ x, y, shape: "triangle" })),
  ...[[3, 0], [5, 0], [5, 2], [3, 2]].map(([x, y]) => ({ x, y, shape: "square" })),
  ...Array.from({ length: 6 }, (_, i) => ({ x: round(7 + Math.cos((i * Math.PI) / 3), 2), y: round(1 + Math.sin((i * Math.PI) / 3), 2), shape: "hexagon" })),
];
const spiral = Array.from({ length: 60 }, (_, i) => ({ x: round((i / 10) * Math.cos(i / 4), 2), y: round((i / 10) * Math.sin(i / 4), 2), path: "spiral" }));
const temperatures = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((month, i) => ({ month, temperature: round(10 - 9 * Math.cos((i * Math.PI) / 6) + 2 * noise(i + 90), 1) }));
const wide = [2020, 2021, 2022, 2023, 2024, 2025].map((year, i) => ({ year: String(year), north: round(10 + 3 * i + 4 * noise(i + 1), 0), south: round(14 + 2 * i + 4 * noise(i + 11), 0) }));

const data = (values) => ({ values });
const x = (field, more = {}) => ({ field, ...more });

/** The gallery, in the order the demo shows it: each chart's name, a line about it, and its spec. */
const gallery = [
  ["Bars", "One bar for each month.", { data: data(monthly), mark: "bar", encoding: { x: x("month"), y: x("amount") } }],
  ["Grouped bars", "`color` with `stack: none` puts the regions side by side.", { data: data(sales), mark: "bar", encoding: { x: x("month"), y: x("amount", { aggregate: "sum", stack: "none" }), color: x("region") } }],
  ["Stacked bars", "`color` stacks the regions.", { data: data(sales), mark: "bar", encoding: { x: x("month"), y: x("amount"), color: x("region") } }],
  ["Normalized bars", "Each region's share of the month.", { data: data(sales), mark: "bar", encoding: { x: x("month"), y: x("amount", { stack: "normalize" }), color: x("region") } }],
  ["Bars across", "`flip` turns the chart on its side.", { data: data(monthly), mark: "bar", encoding: { x: x("month"), y: x("amount") }, charton: { flip: true } }],
  ["Bars and a target", "A `rule` layered on the bars.", { data: data(monthly.map((row) => ({ ...row, target: 85 }))), encoding: { x: x("month") }, layer: [{ mark: "bar", encoding: { y: x("amount") } }, { mark: { type: "rule", color: "crimson", strokeDash: [4, 3] }, encoding: { y: x("target") } }] }],
  ["Lines", "A line for each region.", { data: data(sales), mark: "line", encoding: { x: x("month"), y: x("amount"), color: x("region") } }],
  ["Steps", "`interpolate: step`.", { data: data(monthly), mark: { type: "line", interpolate: "step" }, encoding: { x: x("month"), y: x("amount") } }],
  ["A smoothed line", "Points, and a LOESS line through them.", { data: data(cities), encoding: { x: x("area"), y: x("population") }, layer: [{ mark: "point" }, { mark: "line", charton: { params: { loess: true } } }] }],
  ["A running total", "A `window` transform's cumulative sum.", { data: data(monthly), transform: [{ window: [{ op: "cumulative_sum", field: "amount", as: "running" }] }], mark: "line", encoding: { x: x("month"), y: x("running") } }],
  ["Wide to long", "A `fold` transform turns two columns into series.", { data: data(wide), transform: [{ fold: ["north", "south"], as: ["region", "amount"] }], mark: "line", encoding: { x: x("year"), y: x("amount"), color: x("region") } }],
  ["An area", "", { data: data(temperatures), mark: "area", encoding: { x: x("month"), y: x("temperature") } }],
  ["Stacked areas", "", { data: data(sales), mark: "area", encoding: { x: x("month"), y: x("amount"), color: x("region") } }],
  ["Normalized areas", "", { data: data(sales), mark: "area", encoding: { x: x("month"), y: x("amount", { stack: "normalize" }), color: x("region") } }],
  ["A streamgraph", "`stack: center`.", { data: data(sales), mark: "area", encoding: { x: x("month"), y: x("amount", { stack: "center" }), color: x("region") } }],
  ["Scatter", "", { data: data(cities), mark: "point", encoding: { x: x("area"), y: x("population") } }],
  ["Bubbles", "`size` from a field.", { data: data(cities), mark: { type: "point", opacity: 0.6 }, encoding: { x: x("area"), y: x("population"), size: x("parks") } }],
  ["Colours and shapes", "`color` and `shape` from a field.", { data: data(cities), mark: "point", encoding: { x: x("area"), y: x("population"), color: x("continent"), shape: x("continent") } }],
  ["Labels", "The `text` mark.", { data: data(cities.slice(0, 8)), mark: "text", encoding: { x: x("area"), y: x("population"), text: x("city") } }],
  ["A strip", "Points with `layout: jitter`.", { data: data(commutes), mark: "point", charton: { params: { layout: "jitter" } }, encoding: { x: x("mode"), y: x("minutes") } }],
  ["A beeswarm", "`layout: beeswarm`.", { data: data(commutes), mark: "point", charton: { params: { layout: "beeswarm" } }, encoding: { x: x("mode"), y: x("minutes"), color: x("mode") } }],
  ["Quasirandom", "`layout: quasirandom`.", { data: data(commutes), mark: "point", charton: { params: { layout: "quasirandom" } }, encoding: { x: x("mode"), y: x("minutes"), color: x("mode") } }],
  ["Ticks", "The `tick` mark.", { data: data(commutes), mark: "tick", encoding: { x: x("mode"), y: x("minutes") } }],
  ["A histogram", "Charton's `hist` mark.", { data: data(commutes), charton: { mark: "hist" }, encoding: { x: x("minutes") } }],
  ["A density", "A kernel density of the values.", { data: data(commutes), charton: { mark: "density" }, encoding: { x: x("minutes") } }],
  ["Densities by group", "", { data: data(twoModes), charton: { mark: "density" }, encoding: { x: x("minutes"), color: x("mode") } }],
  ["A cumulative density", "`cumulative: true`.", { data: data(commutes), charton: { mark: "density", params: { cumulative: true } }, encoding: { x: x("minutes") } }],
  ["Boxes", "The `boxplot` mark.", { data: data(commutes), mark: "boxplot", encoding: { x: x("mode"), y: x("minutes") } }],
  ["Violins", "", { data: data(commutes), charton: { mark: "violin" }, encoding: { x: x("mode"), y: x("minutes") } }],
  ["Violins with boxes", "A `quantile-box` transform layered on violins.", { data: data(commutes), encoding: { x: x("mode") }, layer: [{ charton: { mark: "violin" }, encoding: { y: x("minutes") } }, { charton: { mark: "polygon" }, transform: [{ op: "quantile-box", value: "minutes", category: "mode", as: ["qx", "qy", "qpg"] }], encoding: { x: x("qx", { charton: { categoryField: "mode" } }), y: x("qy"), pathGroup: x("qpg") } }] }],
  ["Half violins", "A `band` transform on one side: a ridge or a raincloud's cloud.", { data: data(commutes), charton: { mark: "polygon" }, transform: [{ op: "density", field: "minutes", as: ["value", "density"], "group-by": ["mode"] }, { op: "band", value: "value", width: "density", center: "mode", side: "right", scale: "per-group", as: ["x", "y", "path_group"] }], encoding: { x: x("x", { charton: { categoryField: "mode" } }), y: x("y"), pathGroup: x("path_group"), color: x("mode") } }],
  ["A heatmap", "The `rect` mark, `color` from a number.", { data: data(visits), mark: "rect", encoding: { x: x("day"), y: x("time"), color: x("visits") } }],
  ["A 2D density", "Charton's `density_2d` mark.", { data: data(points2d), charton: { mark: "density_2d" }, encoding: { x: x("x"), y: x("y") } }],
  ["Contours", "Iso-lines of `z` over a grid.", { data: data(surface), charton: { mark: "contour", z: "z", params: { levels: 8 } }, encoding: { x: x("x"), y: x("y") } }],
  ["Error bars", "The `errorbar` mark from `y` to `y2`, on points.", { data: data(scores), encoding: { x: x("team") }, layer: [{ mark: "errorbar", encoding: { y: x("low"), y2: x("high") } }, { mark: "point", encoding: { y: x("mean") } }] }],
  ["Error bars from the rows", "Without `y2`: each group's mean ± its deviation.", { data: data(commutes), mark: "errorbar", encoding: { x: x("mode"), y: x("minutes") } }],
  ["A lollipop", "A `rule` from 0, and a point.", { data: data(monthly.map((row) => ({ ...row, zero: 0 }))), encoding: { x: x("month") }, layer: [{ mark: "rule", encoding: { y: x("zero"), y2: x("amount") } }, { mark: { type: "point", size: 6 }, encoding: { y: x("amount") } }] }],
  ["A dumbbell", "Two years' values joined by a rule, across.", { data: data(before), encoding: { x: x("item") }, layer: [{ mark: { type: "rule", color: "#999" }, encoding: { y: x("y2024"), y2: x("y2025") } }, { mark: { type: "point", color: "#4c78a8" }, encoding: { y: x("y2024") } }, { mark: { type: "point", color: "#f58518" }, encoding: { y: x("y2025") } }], charton: { flip: true } }],
  ["A slope chart", "Each item's line from one year to the next.", { data: data(before.flatMap((row) => [{ item: row.item, year: "2024", spend: row.y2024 }, { item: row.item, year: "2025", spend: row.y2025 }])), encoding: { x: x("year"), y: x("spend"), color: x("item") }, layer: [{ mark: "line" }, { mark: "point" }] }],
  ["A bump chart", "A `window` rank per year, lines and points.", { data: data(ranks), transform: [{ window: [{ op: "rank", field: "score", as: "rank" }], groupby: ["year"] }], encoding: { x: x("year"), y: x("rank", { scale: { reverse: true } }), color: x("name") }, layer: [{ mark: "line" }, { mark: { type: "point", size: 6 } }] }],
  ["Candlesticks", "Two rules: low to high, and open to close.", { data: data(prices), encoding: { x: x("day"), color: x("move") }, layer: [{ mark: "rule", encoding: { y: x("low"), y2: x("high") } }, { mark: { type: "rule", size: 8 }, encoding: { y: x("open"), y2: x("close") } }] }],
  ["A pie", "A `bar` in polar coordinates, without `x`.", { data: data(shares), mark: "bar", encoding: { y: x("share"), color: x("browser") }, charton: { coord: "polar" } }],
  ["A donut", "`innerRadius`.", { data: data(shares), mark: "bar", encoding: { y: x("share"), color: x("browser") }, charton: { coord: "polar", innerRadius: 0.55 } }],
  ["A rose", "A polar `bar` with `x`: a Nightingale chart.", { data: data(winds), mark: "bar", encoding: { x: x("direction"), y: x("days"), color: x("direction") }, charton: { coord: "polar" }, config: { legend: "none" } }],
  ["Small multiples", "`facet` splits the chart by a field.", { data: data(sales), facet: { field: "region" }, mark: "bar", encoding: { x: x("month"), y: x("amount") } }],
  ["Polygons", "Charton's `polygon` mark, one shape per `pathGroup`.", { data: data(shapes), charton: { mark: "polygon" }, encoding: { x: x("x"), y: x("y"), pathGroup: x("shape"), color: x("shape") } }],
  ["A path", "Charton's `path` mark: points joined in their order.", { data: data(spiral), charton: { mark: "path" }, encoding: { x: x("x"), y: x("y"), pathGroup: x("path") } }],
  ["A dark theme", "`theme: dark`, and the `set2` palette.", { data: data(sales), mark: "bar", theme: "dark", config: { palette: "set2" }, encoding: { x: x("month"), y: x("amount"), color: x("region") } }],
  ["Another colour map", "`colorMap: magma` on the heatmap.", { data: data(visits), mark: "rect", config: { colorMap: "magma" }, encoding: { x: x("day"), y: x("time"), color: x("visits") } }],
];

const slug = (name) => name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-").replace(/-$/, "");
const folder = join(here, "gallery");
rmSync(folder, { recursive: true, force: true });
mkdirSync(folder);
gallery.forEach(([name, , spec], i) => writeFileSync(join(folder, `${String(i + 1).padStart(2, "0")}-${slug(name)}.json`), `${JSON.stringify(spec, null, 2)}\n`));

const cell = ([name, about, spec]) => `::: box {padding=s border=subtle border-radius=m}

**${name}**${about === "" ? "" : ` ${about}`}

\`\`\`charton {alt="${name}"}
${JSON.stringify(spec)}
\`\`\`

::: /box`;

writeFileSync(
  join(here, "demo.comp.md"),
  `---
md:
  import:
    - from: "@spike/charton-chart@0"
      names: [charton]
---

# charton 0.9.3: every chart its JSON spec draws

CMD-664's spike (docs/chart-library.md). Each chart below is a \`\`\`\` \`\`\`charton \`\`\`\` block of charton's JSON spec, a
subset of Vega-Lite, drawn live in the page by charton compiled to WebAssembly, at its box's size. Written by
\`gallery.mjs\`, which also writes each spec to \`gallery/\`.

::: grid {min=22rem gap=m}

${gallery.map(cell).join("\n\n")}

::: /grid
`,
);
console.log(`${String(gallery.length)} charts`);
