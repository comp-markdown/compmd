import { describe, expect, it } from "vitest";
import { conditionOf, wmoCondition } from "./forecast.ts";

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

  it("reads each WMO code of a daily forecast", () => {
    expect([0, 2, 3, 48, 55, 57, 65, 77, 82, 86, 95, 99].map(wmoCondition)).toEqual(["clear", "cloudy", "overcast", "fog", "drizzle", "sleet", "rain", "snow", "showers", "snow-showers", "thunder", "hail"]);
  });
});
