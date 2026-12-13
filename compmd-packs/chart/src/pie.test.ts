import { describe, expect, it } from "vitest";
import type { Params } from "./params.ts";
import { drawPie, fieldsOf, slicesOf } from "./pie.ts";

const ROWS = [
  { region: "North", amount: 12 },
  { region: "South", amount: 8 },
  { region: "North", amount: 3 },
  { region: "West", amount: "none" },
];

const use = (params: Partial<Params>): Params => ({ type: "pie", rows: ROWS, scale: "linear", horizontal: false, legend: "auto", plain: false, ...params });

describe("slicesOf", () => {
  it("sums each category's values, in the order the categories first come, and counts what isn't a number as nothing", () => {
    expect(slicesOf(ROWS, "region", "amount")).toEqual([
      ["North", 15],
      ["South", 8],
      ["West", 0],
    ]);
  });
});

describe("fieldsOf", () => {
  it("reads the slices from `series`, or `x`, and their sizes from `value`, or `y`", () => {
    expect(fieldsOf(use({ series: "region", value: "amount" }))).toEqual({ category: "region", value: "amount" });
    expect(fieldsOf(use({ x: "region", y: "amount" }))).toEqual({ category: "region", value: "amount" });
    expect(() => fieldsOf(use({ value: "amount" }))).toThrow("A pie chart needs `series`");
  });
});

describe("drawPie", () => {
  it("draws a slice for each category, titled with its total, under a legend", () => {
    const drawn = drawPie(use({ series: "region", value: "amount" }), 400, 300);
    expect(Array.from(drawn.querySelectorAll("path title"), (title) => title.textContent)).toEqual(["North: 15", "South: 8", "West: 0"]);
    expect(drawn.textContent).toMatch(/North[\s\S]*South[\s\S]*West/);
  });

  it("gives a donut its hole, and leaves out the legend when the use says none", () => {
    const drawn = drawPie(use({ type: "donut", series: "region", value: "amount", legend: "none" }), 400, 300);
    expect(drawn.localName).toBe("svg");
    // An arc with a hole goes out and back: its path has two arcs per slice.
    expect(drawn.querySelector("path")?.getAttribute("d")?.match(/A/g)).toHaveLength(2);
  });

  it("colours the slices from the palette, under a shadow unless plain", () => {
    const fills = (drawn: Element) => Array.from(drawn.querySelectorAll("path"), (path) => path.getAttribute("fill"));
    const shaded = drawPie(use({ series: "region", value: "amount", legend: "none" }), 400, 300);
    expect(fills(shaded)[0]).toBe("#4269d0");
    expect(shaded.querySelector("g")?.getAttribute("filter")).toMatch(/^drop-shadow/);
    const plain = drawPie(use({ series: "region", value: "amount", legend: "none", palette: "set2", plain: true }), 400, 300);
    expect(fills(plain)[0]).toBe("#66c2a5");
    expect(plain.querySelector("g")?.hasAttribute("filter")).toBe(false);
  });
});
