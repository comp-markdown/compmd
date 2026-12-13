import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import mount, { type Params } from "./chart.ts";

const SALES = [
  { month: "Jan", region: "North", amount: 12 },
  { month: "Jan", region: "South", amount: 8 },
  { month: "Feb", region: "North", amount: 15 },
  { month: "Feb", region: "South", amount: 11 },
];

/** A use's params, with the signature's defaults for what it leaves out, as the host contract gives them. */
const use = (params: Partial<Params>): Record<string, unknown> => ({ type: "bar", rows: SALES, scale: "linear", horizontal: false, legend: "auto", plain: false, ...params });

/** The chart's box: its role and label, as a screen reader finds them. */
const boxOf = (target: Element) => target.querySelector('[role="img"]');

/** A mark's fill: its own, or the nearest it inherits, where Plot puts a fill its marks share. */
const fillOf = (mark: Element | null | undefined) => mark?.closest("[fill]")?.getAttribute("fill");

describe("chart", () => {
  it("draws a bar for each row in a box labelled by its fallback, and goes when destroyed", () => {
    const shown = mountForTest(mount, { params: use({ x: "month", y: "amount" }), fallback: "Sales by month" });
    expect(boxOf(shown.target)?.getAttribute("aria-label")).toBe("Sales by month");
    expect(shown.target.querySelectorAll("svg g[aria-label='bar']:not([aria-hidden]) rect")).toHaveLength(SALES.length);
    expect(shown.failures).toEqual([]);
    shown.destroy();
    expect(shown.target.childElementCount).toBe(0);
  });

  it("gives a legend of the series, in the data's order", () => {
    const shown = mountForTest(mount, { params: use({ x: "month", y: "amount", series: "region" }) });
    expect(shown.target.textContent).toMatch(/North[\s\S]*South/);
    shown.update(use({ x: "month", y: "amount", series: "region", legend: "none" }));
    expect(shown.target.textContent).not.toContain("North");
    shown.destroy();
  });

  it.each<[Params["type"], Partial<Params>]>([
    ["line", { x: "month", y: "amount", series: "region" }],
    ["area", { x: "month", y: "amount", series: "region" }],
    ["scatter", { x: "amount", y: "amount", size: "amount" }],
    ["histogram", { x: "amount" }],
    // Without its legend, whose ramp Plot paints on a canvas, which happy-dom lacks: the page tests draw it.
    ["heatmap", { x: "month", y: "region", value: "amount", legend: "none" }],
    ["box", { x: "region", y: "amount" }],
    ["pie", { series: "region", value: "amount" }],
    ["donut", { x: "month", y: "amount" }],
  ])("draws a %s chart", (type, fields) => {
    const shown = mountForTest(mount, { params: use({ type, ...fields }) });
    expect(shown.failures).toEqual([]);
    expect(shown.target.querySelector("svg")).not.toBeNull();
    shown.destroy();
  });

  it("turns categories along the bottom too wide for their columns, and leaves short ones level", () => {
    const rows = Array.from({ length: 15 }, (_, i) => ({ area: `conformance-area-${String(i)}`, section: "1", cases: i }));
    const turned = (params: Partial<Params>) => {
      const shown = mountForTest(mount, { params: use({ type: "heatmap", y: "section", value: "cases", legend: "none", ...params }) });
      const labels = Array.from(shown.target.querySelectorAll("svg g[aria-label='x-axis tick label'] text"));
      shown.destroy();
      return labels.length > 0 && labels.every((label) => label.closest("[transform*='rotate(-45']") !== null);
    };
    expect(turned({ rows, x: "area" })).toBe(true);
    expect(turned({ rows: SALES, x: "month", y: "region", value: "amount" })).toBe(false);
  });

  it("fails with the field a kind needs, shows its fallback, and draws again once given it", () => {
    const shown = mountForTest(mount, { params: use({ x: "month" }), fallback: "Sales by month" });
    expect(shown.failures).toEqual(["A bar chart needs `y`, the name of a field of its rows."]);
    expect(shown.target.querySelector("svg")).toBeNull();
    shown.update(use({ x: "month", y: "amount" }));
    expect(shown.target.querySelector("svg")).not.toBeNull();
    shown.destroy();
  });

  it("gives its description to a screen reader", () => {
    const shown = mountForTest(mount, { params: use({ x: "month", y: "amount", description: "North sells more each month." }) });
    expect(boxOf(shown.target)?.getAttribute("aria-description")).toBe("North sells more each month.");
    shown.destroy();
  });

  it.each<[Params["type"], Partial<Params>, string]>([
    ["bar", { x: "month", y: "amount" }, "g[aria-label='bar'] rect"],
    ["line", { x: "month", y: "amount" }, "g[aria-label='line'] path"],
    ["area", { x: "month", y: "amount" }, "g[aria-label='line'] path"],
    ["scatter", { x: "amount", y: "amount" }, "g[aria-label='dot'] circle"],
    ["histogram", { x: "amount" }, "g[aria-label='rect'] rect"],
  ])("draws a %s chart without series in the palette's first colour, shaded", (type, fields, marks) => {
    const shown = mountForTest(mount, { params: use({ type, ...fields }) });
    const mark = shown.target.querySelector(marks);
    const group = mark?.closest("g[aria-label]");
    expect([mark?.getAttribute("fill"), mark?.getAttribute("stroke"), group?.getAttribute("fill"), group?.getAttribute("stroke")]).toContain("#4269d0");
    expect(group?.getAttribute("filter")).toMatch(/^drop-shadow/);
    shown.destroy();
  });

  it("puts a shine over the bars, hidden from a screen reader, and none when plain", () => {
    const shown = mountForTest(mount, { params: use({ x: "month", y: "amount" }) });
    const shine = () => shown.target.querySelector("g[aria-label='bar'][aria-hidden='true']");
    expect(shine()?.querySelectorAll("rect")).toHaveLength(SALES.length);
    expect(fillOf(shine()?.querySelector("rect"))).toMatch(/^url\(#compmd-chart-\d+-shine\)$/);
    expect(shown.target.querySelector("linearGradient")).not.toBeNull();
    shown.update(use({ x: "month", y: "amount", plain: true }));
    expect(shine()).toBeNull();
    shown.destroy();
  });

  it("draws Plot's own flat look when plain, in the text's colour, or the palette's colour", () => {
    const shown = mountForTest(mount, { params: use({ x: "month", y: "amount", plain: true }) });
    const bars = () => shown.target.querySelector("g[aria-label='bar']");
    expect(fillOf(bars()?.querySelector("rect"))).toBe("currentColor");
    expect(bars()?.hasAttribute("filter")).toBe(false);
    shown.update(use({ x: "month", y: "amount", plain: true, palette: "tomato" }));
    expect(fillOf(bars()?.querySelector("rect"))).toBe("tomato");
    shown.destroy();
  });

  it("colours the series from the palette's scheme, and fails for one colour given to several series", () => {
    const shown = mountForTest(mount, { params: use({ x: "month", y: "amount", series: "region", palette: "set2" }) });
    expect(shown.target.querySelector("g[aria-label='bar'] rect")?.getAttribute("fill")).toBe("#66c2a5");
    shown.update(use({ x: "month", y: "amount", series: "region", palette: "tomato" }));
    expect(shown.failures).toEqual(["`palette` is a colour, but the chart's `series` need one each: name a scheme, such as tableau10 or set2."]);
    shown.destroy();
  });

  it("leaves no style element in what it draws", () => {
    const shown = mountForTest(mount, { params: use({ x: "month", y: "amount", series: "region" }) });
    expect(boxOf(shown.target)?.querySelector("style")).toBeNull();
    shown.destroy();
  });
});
