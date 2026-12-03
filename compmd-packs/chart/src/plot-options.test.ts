import { describe, expect, it } from "vitest";
import type { Params } from "./params.ts";
import { drawnBy, inOrder } from "./plot-options.ts";

const ROWS = [
  { month: "Mar", region: "North", amount: 1 },
  { month: "Jan", region: "South", amount: 2 },
  { month: "Mar", region: "South", amount: 3 },
];

const use = (params: Partial<Params>): Params => ({ type: "bar", rows: ROWS, horizontal: false, legend: "auto", plain: false, ...params });

describe("inOrder", () => {
  it("gives a field's values once each, in the order the rows first give them", () => {
    expect(inOrder(ROWS, "month")).toEqual(["Mar", "Jan"]);
  });
});

describe("drawnBy", () => {
  it("keeps a bar chart's categories and series in the data's order, titled by the fields", () => {
    const drawn = drawnBy(use({ x: "month", y: "amount", series: "region" }));
    // The bars slimmer than Plot's, apart by 30% of their band.
    expect(drawn.x).toEqual({ label: "month", domain: ["Mar", "Jan"], padding: 0.3 });
    expect(drawn.y).toEqual({ label: "amount" });
    expect(drawn.color).toEqual({ legend: true, domain: ["North", "South"], label: "region" });
  });

  it("puts the categories down the side when horizontal, with the labels the use gives", () => {
    const drawn = drawnBy(use({ x: "month", y: "amount", horizontal: true, xlabel: "Month", ylabel: "Sales" }));
    expect(drawn.y).toEqual({ label: "Month", domain: ["Mar", "Jan"], padding: 0.3 });
    expect(drawn.x).toEqual({ label: "Sales" });
  });

  it("facets grouped bars by category, the series side by side", () => {
    const drawn = drawnBy(use({ x: "month", y: "amount", series: "region", stack: "grouped" }));
    expect(drawn.fx).toEqual({ label: "month", domain: ["Mar", "Jan"], padding: 0.3 });
    expect(drawn.x).toEqual({ axis: null, domain: ["North", "South"] });
  });

  it("draws text along a line as points in the data's order, and numbers on Plot's own scale", () => {
    expect(drawnBy(use({ type: "line", x: "month", y: "amount" })).x).toEqual({ label: "month", type: "point", domain: ["Mar", "Jan"] });
    expect(drawnBy(use({ type: "line", x: "amount", y: "amount" })).x).toEqual({ label: "amount" });
  });

  it("titles a histogram's counts, and leaves out the legend when the use says none", () => {
    const drawn = drawnBy(use({ type: "histogram", x: "amount", series: "region", legend: "none" }));
    expect(drawn.y).toEqual({ label: "Count" });
    expect(drawn.color).toMatchObject({ legend: false });
  });

  it("keeps Plot's own bar widths when plain, and colours the series from the palette's scheme", () => {
    expect(drawnBy(use({ x: "month", y: "amount", plain: true })).x).toEqual({ label: "month", domain: ["Mar", "Jan"] });
    expect(drawnBy(use({ x: "month", y: "amount", series: "region", palette: "set2" })).color).toMatchObject({ scheme: "set2" });
  });

  it.each<[Partial<Params>, string]>([
    [{ type: "bar", x: "month" }, "A bar chart needs `y`"],
    [{ type: "heatmap", x: "month", y: "region" }, "A heatmap chart needs `value`"],
    [{ type: "histogram" }, "A histogram chart needs `x`"],
    [{ type: "box" }, "A box chart needs `y`"],
  ])("names the field a kind needs: %j", (params, message) => {
    expect(() => drawnBy(use(params))).toThrow(message);
  });
});
