import { describe, expect, it } from "vitest";
import { fromRows } from "./rows.ts";

const FIELDS = { date: "day", condition: "weather", high: "max", low: "min", time: "at", temperature: "temp" };

describe("rows", () => {
  it("read a row with a date as a day, by the fields named, numbers from CSV text too, leaving out what isn't what it should be", () => {
    const rows = [
      { day: "2026-12-01", weather: "Rain", max: "6.4", min: 1.8 },
      { day: "2026-12-02", weather: 3, max: 5, min: "cold" },
      { day: "2026-12-03", weather: "meteors", max: "" },
    ];
    const { days, unit } = fromRows(rows, FIELDS, "°F");
    expect(days).toEqual([{ date: "2026-12-01", condition: "rain", high: 6.4, low: 1.8 }, { date: "2026-12-02", condition: "overcast", high: 5 }, { date: "2026-12-03" }]);
    expect(unit).toBe("°F");
  });

  it("read a row with a time as an hour, and the first row as the weather now, its details in fields of their own names", () => {
    const rows = [
      { at: "2026-12-01T13:00", weather: "cloudy", temp: "6", "feels-like": 3, wind: "18 mph", "wind-direction": 270, humidity: 81, "rain-chance": 40, sunrise: "2026-12-01T07:58", sunset: "2026-12-01T16:01" },
      { at: "2026-12-01T14:00", weather: 61, temp: 5.5, "rain-chance": "70" },
    ];
    const forecast = fromRows(rows, FIELDS, "°C");
    expect(forecast.hours).toEqual([
      { time: "2026-12-01T13:00", condition: "cloudy", temperature: 6, rainChance: 40 },
      { time: "2026-12-01T14:00", condition: "rain", temperature: 5.5, rainChance: 70 },
    ]);
    expect(forecast.now).toEqual({ time: "2026-12-01T13:00", condition: "cloudy", temperature: 6, feelsLike: 3, windSpeed: 18, windDirection: 270, humidity: 81, rainChance: 40, sunrise: "2026-12-01T07:58", sunset: "2026-12-01T16:01" });
    expect(forecast.windUnit).toBe("mph");
    expect(forecast.days).toEqual([]);
  });

  it("are no weather when they aren't a list, as data that couldn't be had", () => {
    expect(fromRows(null, FIELDS, "°C")).toEqual({ days: [], hours: [], unit: "°C", windUnit: "km/h" });
  });
});
