import { describe, expect, it } from "vitest";
import { forecastFrom, type SourceInput } from "./index.ts";

const input = (more: Partial<SourceInput> = {}): SourceInput => ({ date: "date", condition: "condition", high: "high", low: "low", time: "time", temperature: "temperature", unit: "°C", ...more });

describe("forecastFrom", () => {
  it("reads the source the use names", () => {
    expect(forecastFrom("rows", input({ rows: [{ date: "2026-12-01" }] })).days).toEqual([{ date: "2026-12-01" }]);
    expect(forecastFrom("open-meteo", input({ forecast: { daily: { time: ["2026-12-03"] } } })).days).toEqual([{ date: "2026-12-03" }]);
  });

  it("says a service's forecast isn't there until it loads", () => {
    expect(() => forecastFrom("nws", input())).toThrow("The nws forecast isn't there");
  });

  it("says what to import for a view whose data the response doesn't hold", () => {
    const daily = input({ forecast: { daily: { time: ["2026-12-03"] } } });
    expect(() => forecastFrom("open-meteo", daily, "hourly")).toThrow("The hourly view needs `hourly=");
    expect(() => forecastFrom("open-meteo", daily, "today")).toThrow("The today view needs `current=");
    expect(() => forecastFrom("rows", input({ rows: [{ date: "2026-12-01" }] }), "hourly")).toThrow("The hourly view needs rows with a `time` each.");
  });
});
