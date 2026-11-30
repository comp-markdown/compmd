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
const use = (params: Partial<Params>): Record<string, unknown> => ({ type: "bar", rows: SALES, horizontal: false, legend: "auto", ...params });

/** The chart's box: its role and label, as a screen reader finds them. */
const boxOf = (target: Element) => target.querySelector('[role="img"]');

describe("chart", () => {
  it("draws a bar for each row in a box labelled by its fallback, and goes when destroyed", () => {
    const shown = mountForTest(mount, { params: use({ x: "month", y: "amount" }), fallback: "Sales by month" });
    expect(boxOf(shown.target)?.getAttribute("aria-label")).toBe("Sales by month");
    expect(shown.target.querySelectorAll("svg g[aria-label='bar'] rect")).toHaveLength(SALES.length);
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

  it("leaves no style element in what it draws", () => {
    const shown = mountForTest(mount, { params: use({ x: "month", y: "amount", series: "region" }) });
    expect(boxOf(shown.target)?.querySelector("style")).toBeNull();
    shown.destroy();
  });
});
