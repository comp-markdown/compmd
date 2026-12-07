import { describe, expect, it } from "vitest";
import { fingeringOf } from "./fingering.ts";

describe("fingeringOf", () => {
  it("reads a fret a character, x for a string not played", () => {
    expect(fingeringOf("x32010", "guitar")).toEqual({ frets: [-1, 3, 2, 0, 1, 0], baseFret: 1, barres: [] });
    expect(fingeringOf("2010", "ukulele")).toEqual({ frets: [2, 0, 1, 0], baseFret: 1, barres: [] });
  });

  it("reads separated frets, counted from the first one used when high up the neck", () => {
    expect(fingeringOf("x 10 12 12 11 10", "guitar")).toEqual({ frets: [-1, 1, 3, 3, 2, 1], baseFret: 10, barres: [] });
    expect(fingeringOf("5-7-7-6-5-5", "guitar")).toEqual({ frets: [1, 3, 3, 2, 1, 1], baseFret: 5, barres: [] });
  });

  it("fails on a token that isn't a fret, and on a fret too few", () => {
    expect(() => fingeringOf("x3201o", "guitar")).toThrow(/"o" is neither a fret nor x/);
    expect(() => fingeringOf("x3201", "guitar")).toThrow(/has 5 frets: a guitar's fingering has one for each of its 6 strings/);
  });
});
