import { describe, expect, it } from "vitest";
import { fitOf } from "./fit.ts";
import type { ExpandedParam } from "./tree.ts";

const params = (given: Record<string, unknown>): ExpandedParam[] => Object.entries(given).map(([key, value]) => ({ key, breakpoint: null, value }));

describe("fitOf: what a component gets as `fit` (spec §7.4)", () => {
  it("is contain, centred, for a box with neither param", () => {
    expect(fitOf([], false)).toEqual({ mode: "contain", x: 0.5, y: 0.5, sized: false });
  });

  it("takes each mode as written", () => {
    for (const mode of ["contain", "cover", "fill"]) expect(fitOf(params({ "object-fit": mode }), false).mode).toBe(mode);
  });

  it("reads two positions as the block one, then the inline one", () => {
    expect(fitOf(params({ "object-position": "end start" }), false)).toMatchObject({ x: 0, y: 1, sized: false });
    expect(fitOf(params({ "object-position": "start end" }), false)).toMatchObject({ x: 1, y: 0, sized: false });
    expect(fitOf(params({ "object-position": "center end" }), false)).toMatchObject({ x: 1, y: 0.5, sized: false });
  });

  it("reads one position as both", () => {
    expect(fitOf(params({ "object-position": "start" }), false)).toMatchObject({ x: 0, y: 0, sized: false });
    expect(fitOf(params({ "object-position": "end" }), false)).toMatchObject({ x: 1, y: 1, sized: false });
  });

  it("counts the inline position from the right in a right-to-left box, the block one from the top still", () => {
    expect(fitOf(params({ "object-position": "center start" }), true)).toMatchObject({ x: 1, y: 0.5, sized: false });
    expect(fitOf(params({ "object-position": "start end" }), true)).toMatchObject({ x: 0, y: 0, sized: false });
    expect(fitOf([], true)).toMatchObject({ x: 0.5, y: 0.5, sized: false });
  });

  it("takes the value written without a breakpoint, the only one a processor passes", () => {
    const given: ExpandedParam[] = [
      { key: "object-fit", breakpoint: "md", value: "fill" },
      { key: "object-fit", breakpoint: null, value: "cover" },
    ];
    expect(fitOf(given, false).mode).toBe("cover");
  });

  it("is sized when the box has a width, a height, an aspect ratio or fill, at any breakpoint", () => {
    for (const [key, value] of [["width", "20rem"], ["height", "10rem"], ["aspect-ratio", "16/9"], ["fill", true]] as const) {
      expect(fitOf(params({ [key]: value }), false).sized, key).toBe(true);
    }
    expect(fitOf([{ key: "width", breakpoint: "md", value: "50%" }], false).sized).toBe(true);
    expect(fitOf(params({ fill: false, width: "auto", "aspect-ratio": "none", padding: "m" }), false).sized).toBe(false);
  });

  it("counts a value the processor wouldn't have passed as the default", () => {
    expect(fitOf(params({ "object-fit": "none", "object-position": "left top" }), false)).toEqual({ mode: "contain", x: 0.5, y: 0.5, sized: false });
    expect(fitOf(params({ "object-position": 3 }), false)).toMatchObject({ x: 0.5, y: 0.5, sized: false });
  });
});
