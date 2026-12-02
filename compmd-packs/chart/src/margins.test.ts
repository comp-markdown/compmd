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

  it("leaves room for no category when the side is numbers", () => {
    expect(marginsOf(12, { label: "amount" }).marginLeft).toBe(48);
    expect(marginsOf(12, { domain: [0, 1000000] }).marginLeft).toBe(48);
  });
});
