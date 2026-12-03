import { describe, expect, it } from "vitest";
import { lookOf } from "./look.ts";

describe("lookOf", () => {
  it("colours a chart without series in the palette's first colour, with a shine, a shadow and slimmer bars", () => {
    const look = lookOf({ plain: false });
    expect(look.colour).toBe("#4269d0");
    expect(look.shadow).toMatch(/^drop-shadow/);
    expect(look.shine).toMatch(/^url\(#compmd-chart-\d+-shine\)$/);
    expect(look.barGap).toBeGreaterThan(0.1);
    expect(look.defs).toHaveLength(1);
  });

  it("takes a scheme's first colour, and the scheme for the series", () => {
    expect(lookOf({ plain: false, palette: "set2", series: "region" })).toMatchObject({ colour: "#66c2a5", scheme: "set2" });
  });

  it("takes a CSS colour for a chart without series", () => {
    expect(lookOf({ plain: false, palette: "tomato" })).toMatchObject({ colour: "tomato", scheme: undefined });
  });

  it("refuses a single colour for a chart with series, which need one each", () => {
    expect(() => lookOf({ plain: false, palette: "tomato", series: "region" })).toThrow("`palette` is a colour");
  });

  it("is Plot's own look when plain: the text's colour, flat, unless the palette gives a colour", () => {
    expect(lookOf({ plain: true })).toEqual({ colour: "currentColor", scheme: undefined, defs: [] });
    expect(lookOf({ plain: true, palette: "tomato" })).toEqual({ colour: "tomato", scheme: undefined, defs: [] });
  });

  it("names each chart's gradients apart, so two charts on a page don't share them", () => {
    expect(lookOf({ plain: false }).shine).not.toBe(lookOf({ plain: false }).shine);
  });
});
