import { describe, expect, it } from "vitest";
import { dayCondition } from "../forecast.ts";
import { fromBrightSky } from "./bright-sky.ts";

describe("bright-sky", () => {
  const record = (timestamp: string, temperature: number, icon: string) => ({ timestamp, temperature, icon, wind_speed: 14.4, wind_direction: 230, relative_humidity: 88, precipitation_probability: 30 });

  it("reads `/weather`'s hours, and gathers them into days, each its highest and lowest, its weather the most telling of two hours or more", () => {
    const weather = [
      record("2026-12-01T00:00:00+01:00", 1.2, "cloudy"),
      record("2026-12-01T12:00:00+01:00", 5.8, "rain"),
      record("2026-12-01T13:00:00+01:00", 6.1, "rain"),
      record("2026-12-01T14:00:00+01:00", 5.0, "thunderstorm"),
      record("2026-12-02T01:00:00+01:00", -0.5, "clear-night"),
    ];
    const forecast = fromBrightSky({ weather });
    expect(forecast.days).toEqual([
      { date: "2026-12-01", high: 6.1, low: 1.2, condition: "rain" },
      { date: "2026-12-02", high: -0.5, low: -0.5, condition: "clear" },
    ]);
    expect(forecast.hours.at(-1)).toEqual({ time: "2026-12-02T01:00:00+01:00", temperature: -0.5, condition: "clear", rainChance: 30, night: true });
    expect(forecast.now).toEqual({ time: "2026-12-01T00:00:00+01:00", temperature: 1.2, condition: "overcast", windSpeed: 14.4, windDirection: 230, humidity: 88, rainChance: 30 });
  });

  it("reads `/current_weather` as the weather now", () => {
    const current = { weather: { timestamp: "2026-12-01T13:30:00+01:00", temperature: 4.6, icon: "partly-cloudy-day", wind_speed_10: 11.2, wind_direction_10: 240, relative_humidity: 79 } };
    expect(fromBrightSky(current)).toEqual({
      days: [],
      hours: [],
      now: { time: "2026-12-01T13:30:00+01:00", temperature: 4.6, condition: "cloudy", windSpeed: 11.2, windDirection: 240, humidity: 79 },
      unit: "°C",
      windUnit: "km/h",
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
