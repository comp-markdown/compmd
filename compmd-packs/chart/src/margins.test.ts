import { describe, expect, it } from "vitest";
import { marginsOf } from "./margins.ts";

describe("marginsOf", () => {
  it("is Plot's for its own 10-pixel text, and grows with the chart's", () => {
    expect(marginsOf(10)).toEqual({ marginTop: 20, marginRight: 20, marginBottom: 30, marginLeft: 40 });
    expect(marginsOf(12)).toEqual({ marginTop: 24, marginRight: 24, marginBottom: 36, marginLeft: 48 });
  });

  it("leaves room on the left for the longest category down the side and the axis's title, never less than Plot's", () => {
    expect(marginsOf(12, { domain: ["Morning", "Midday", "Evening"] }).marginLeft).toBe(80);
    expect(marginsOf(12, { domain: ["AM", "PM"] }).marginLeft).toBe(48);
  });

  it("leaves the labels along the bottom level while each fits its column", () => {
    const margins = marginsOf(12, undefined, { domain: ["Jan", "Feb", "Mar"] }, 640);
    expect(margins.xTickRotate).toBeUndefined();
    expect(margins.marginBottom).toBe(36);
  });

  it("turns the labels along the bottom 45° when the longest is wider than its column, the bottom margin as tall as they are", () => {
    // 15 columns in 640 pixels are 38 wide; "definitions-and-uses" is about 144.
    const areas = ["base-syntax", "containers", "definitions-and-uses", ...Array.from({ length: 12 }, (_, i) => `area-${String(i)}`)];
    const margins = marginsOf(12, undefined, { domain: areas }, 640);
    expect(margins.xTickRotate).toBe(-45);
    expect(margins.marginBottom).toBe(Math.round(20 * 12 * 0.6 * Math.SQRT1_2 + 12 * Math.SQRT1_2 + 30));
  });

  it("widens the left margin for the first turned label, which reaches left of its column", () => {
    const margins = marginsOf(12, undefined, { domain: ["a-rather-long-category-name", "b"] }, 120);
    expect(margins.marginLeft).toBeGreaterThan(48);
  });

  it("turns no labels when the bottom is numbers or the width isn't known", () => {
    expect(marginsOf(12, undefined, { label: "amount" }, 100).xTickRotate).toBeUndefined();
    expect(marginsOf(12, undefined, { domain: ["a-rather-long-category-name"] }).xTickRotate).toBeUndefined();
  });

  it("leaves room for no category when the side is numbers", () => {
    expect(marginsOf(12, { label: "amount" }).marginLeft).toBe(48);
    expect(marginsOf(12, { domain: [0, 1000000] }).marginLeft).toBe(48);
  });
});
