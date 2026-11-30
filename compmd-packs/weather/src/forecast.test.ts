import { describe, expect, it } from "vitest";
import { conditionOf, daysOf } from "./forecast.ts";

const FIELDS = { date: "day", condition: "weather", high: "max", low: "min" };

describe("daysOf", () => {
  it("reads each row by the fields named, numbers from CSV text too, leaving out what isn't what it should be", () => {
    const rows = [
      { day: "2026-12-01", weather: "Rain", max: "6.4", min: 1.8 },
      { day: "2026-12-02", weather: 3, max: 5, min: "cold" },
      { day: "2026-12-03", weather: "meteors", max: "" },
    ];
    expect(daysOf(rows, FIELDS)).toEqual([
      { date: "2026-12-01", condition: "rain", high: 6.4, low: 1.8 },
      { date: "2026-12-02", condition: "overcast", high: 5 },
      { date: "2026-12-03" },
    ]);
  });

  it("keeps the first `days`", () => {
    expect(daysOf([{ day: "2026-12-01" }, { day: "2026-12-02" }], FIELDS, 1)).toEqual([{ date: "2026-12-01" }]);
  });
});

describe("conditionOf", () => {
  it("takes a condition's name, or a WMO weather code as a number or as text", () => {
    expect([conditionOf("snow-showers"), conditionOf(" Clear "), conditionOf(95), conditionOf("61"), conditionOf(4), conditionOf("sunny")]).toEqual([
      "snow-showers",
      "clear",
      "thunder",
      "rain",
      undefined,
      undefined,
    ]);
  });
});
