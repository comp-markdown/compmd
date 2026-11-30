import { describe, expect, it } from "vitest";
import { dayCondition, fromBrightSky } from "./bright-sky.ts";
import { forecastFrom } from "./index.ts";
import { fromNws, nwsCondition } from "./nws.ts";
import { fromOpenMeteo } from "./open-meteo.ts";
import { fromRows } from "./rows.ts";

const FIELDS = { date: "day", condition: "weather", high: "max", low: "min" };

describe("rows", () => {
  it("reads each row by the fields named, numbers from CSV text too, leaving out what isn't what it should be", () => {
    const rows = [
      { day: "2026-12-01", weather: "Rain", max: "6.4", min: 1.8 },
      { day: "2026-12-02", weather: 3, max: 5, min: "cold" },
      { day: "2026-12-03", weather: "meteors", max: "" },
    ];
    expect(fromRows(rows, FIELDS, "°F")).toEqual({
      days: [{ date: "2026-12-01", condition: "rain", high: 6.4, low: 1.8 }, { date: "2026-12-02", condition: "overcast", high: 5 }, { date: "2026-12-03" }],
      unit: "°F",
    });
  });

  it("are no days when they aren't a list, as data that couldn't be had", () => {
    expect(fromRows(null, FIELDS, "°C").days).toEqual([]);
  });
});

describe("open-meteo", () => {
  it("reads the daily lists into days, with the unit the response gives", () => {
    const response = { daily_units: { temperature_2m_max: "°F" }, daily: { time: ["2026-12-01", "2026-12-02"], weather_code: [61, null], temperature_2m_max: [40, 38], temperature_2m_min: [30, "cold"] } };
    expect(fromOpenMeteo(response)).toEqual({ days: [{ date: "2026-12-01", condition: "rain", high: 40, low: 30 }, { date: "2026-12-02", high: 38 }], unit: "°F" });
  });

  it("says what to import when the response has no daily times", () => {
    expect(() => fromOpenMeteo({ hourly: {} })).toThrow("daily=weather_code,temperature_2m_max,temperature_2m_min");
  });
});

describe("nws", () => {
  const periods = [
    { startTime: "2026-11-30T18:00:00-05:00", isDaytime: false, temperature: 37, temperatureUnit: "F", shortForecast: "Clear" },
    { startTime: "2026-12-01T06:00:00-05:00", isDaytime: true, temperature: 49, temperatureUnit: "F", shortForecast: "Mostly Sunny" },
    { startTime: "2026-12-01T18:00:00-05:00", isDaytime: false, temperature: 33, temperatureUnit: "F", shortForecast: "Chance Rain Showers" },
    { startTime: "2026-12-02T06:00:00-05:00", isDaytime: true, temperature: 45, temperatureUnit: "F", shortForecast: "Showers And Thunderstorms Likely" },
  ];

  it("pairs a day's period with the night after it, the day's weather from its words", () => {
    expect(fromNws({ properties: { periods } })).toEqual({
      days: [
        { date: "2026-11-30", low: 37, condition: "clear" },
        { date: "2026-12-01", high: 49, condition: "clear", low: 33 },
        { date: "2026-12-02", high: 45, condition: "thunder" },
      ],
      unit: "°F",
    });
  });

  it("reads a forecast's words, the most telling first", () => {
    expect(["Patchy Fog", "Partly Cloudy", "Cloudy", "Snow Showers Likely", "Light Snow", "Freezing Rain", "Drizzle", "Rain", "Sunny", "Windy"].map(nwsCondition)).toEqual([
      "fog",
      "cloudy",
      "overcast",
      "snow-showers",
      "snow",
      "sleet",
      "drizzle",
      "rain",
      "clear",
      undefined,
    ]);
  });

  it("says what to import when the response has no periods", () => {
    expect(() => fromNws({ properties: {} })).toThrow("/gridpoints/");
  });
});

describe("bright-sky", () => {
  const hour = (timestamp: string, temperature: number, icon: string) => ({ timestamp, temperature, icon });

  it("gathers the hours into days by their date, each its highest and lowest, its weather the most telling of two hours or more", () => {
    const weather = [
      hour("2026-12-01T00:00:00+01:00", 1.2, "cloudy"),
      hour("2026-12-01T12:00:00+01:00", 5.8, "rain"),
      hour("2026-12-01T13:00:00+01:00", 6.1, "rain"),
      hour("2026-12-01T14:00:00+01:00", 5.0, "thunderstorm"),
      hour("2026-12-02T09:00:00+01:00", -0.5, "clear-day"),
    ];
    expect(fromBrightSky({ weather })).toEqual({
      days: [
        { date: "2026-12-01", high: 6.1, low: 1.2, condition: "rain" },
        { date: "2026-12-02", high: -0.5, low: -0.5, condition: "clear" },
      ],
      unit: "°C",
    });
  });

  it("takes the most telling of a day's conditions when none lasts two hours", () => {
    expect(dayCondition(["clear", "snow"])).toBe("snow");
    expect(dayCondition([])).toBeUndefined();
  });

  it("says what to import when the response has no weather", () => {
    expect(() => fromBrightSky({})).toThrow("api.brightsky.dev/weather");
  });
});

describe("forecastFrom", () => {
  it("reads the source the use names, and keeps the first `days`", () => {
    const input = { rows: [{ date: "2026-12-01" }, { date: "2026-12-02" }], date: "date", condition: "condition", high: "high", low: "low", unit: "°C" };
    expect(forecastFrom("rows", input, 1).days).toEqual([{ date: "2026-12-01" }]);
    expect(forecastFrom("open-meteo", { ...input, forecast: { daily: { time: ["2026-12-03"] } } }).days).toEqual([{ date: "2026-12-03" }]);
  });
});
