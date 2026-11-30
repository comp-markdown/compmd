import { describe, expect, it } from "vitest";
import { fromOpenMeteo } from "./open-meteo.ts";

/** An Open-Meteo response with `current`, `hourly` and `daily`, as `timezone=auto` writes its times. */
const RESPONSE = {
  current_units: { temperature_2m: "°F", wind_speed_10m: "mp/h" },
  current: { time: "2026-12-01T13:15", temperature_2m: 43.2, apparent_temperature: 38, relative_humidity_2m: 81, weather_code: 2, wind_speed_10m: 11, wind_direction_10m: 250, is_day: 1 },
  hourly_units: { temperature_2m: "°F" },
  hourly: { time: ["2026-12-01T13:00", "2026-12-01T14:00"], temperature_2m: [43, 42], weather_code: [2, 61], precipitation_probability: [10, 60], is_day: [1, 0] },
  daily_units: { temperature_2m_max: "°F" },
  daily: { time: ["2026-12-01", "2026-12-02"], weather_code: [61, null], temperature_2m_max: [45, 38], temperature_2m_min: [30, "cold"], sunrise: ["2026-12-01T07:58"], sunset: ["2026-12-01T16:31"], precipitation_probability_max: [60] },
};

describe("open-meteo", () => {
  it("reads the daily lists into days, with the unit the response gives", () => {
    const { days, unit } = fromOpenMeteo(RESPONSE);
    expect(days).toEqual([{ date: "2026-12-01", condition: "rain", high: 45, low: 30 }, { date: "2026-12-02", high: 38 }]);
    expect(unit).toBe("°F");
  });

  it("reads the hourly lists into hours, night ones told", () => {
    expect(fromOpenMeteo(RESPONSE).hours).toEqual([
      { time: "2026-12-01T13:00", condition: "cloudy", temperature: 43, rainChance: 10, night: false },
      { time: "2026-12-01T14:00", condition: "rain", temperature: 42, rainChance: 60, night: true },
    ]);
  });

  it("reads `current` as the weather now, with today's chance of rain, sunrise and sunset, and the wind's unit", () => {
    const forecast = fromOpenMeteo(RESPONSE);
    expect(forecast.now).toEqual({
      time: "2026-12-01T13:15",
      condition: "cloudy",
      temperature: 43.2,
      feelsLike: 38,
      windSpeed: 11,
      windDirection: 250,
      humidity: 81,
      night: false,
      rainChance: 60,
      sunrise: "2026-12-01T07:58",
      sunset: "2026-12-01T16:31",
    });
    expect(forecast.windUnit).toBe("mp/h");
  });

  it("says what to import when the response has none of its parts", () => {
    expect(() => fromOpenMeteo({ minutely_15: {} })).toThrow("daily=weather_code,temperature_2m_max,temperature_2m_min");
  });
});
