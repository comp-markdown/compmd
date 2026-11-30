import { describe, expect, it } from "vitest";
import { forecastOf } from "./forecast.ts";

const FORECAST = {
  daily_units: { temperature_2m_max: "°F" },
  daily: { time: ["2026-12-01", "2026-12-02", "2026-12-03"], weather_code: [3, 61, null], temperature_2m_max: [40, 38, 36], temperature_2m_min: [30, "cold", 28] },
};

describe("forecastOf", () => {
  it("reads each day's code, high and low, and the temperatures' unit, leaving out what isn't a number", () => {
    expect(forecastOf(FORECAST)).toEqual({
      days: [
        { date: "2026-12-01", code: 3, high: 40, low: 30 },
        { date: "2026-12-02", code: 61, high: 38 },
        { date: "2026-12-03", high: 36, low: 28 },
      ],
      unit: "°F",
    });
  });

  it("keeps the first `days`, and takes °C when the forecast says no unit", () => {
    const { days, unit } = forecastOf({ daily: { time: ["2026-12-01", "2026-12-02"] } }, 1);
    expect(days).toEqual([{ date: "2026-12-01" }]);
    expect(unit).toBe("°C");
  });

  it("says what to import when the forecast has no daily times", () => {
    expect(() => forecastOf({ hourly: {} })).toThrow("A weather forecast needs Open-Meteo's `daily` with its `time`");
    expect(() => forecastOf("rain")).toThrow("`daily`");
  });
});
