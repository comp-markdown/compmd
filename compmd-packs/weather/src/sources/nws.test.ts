import { describe, expect, it } from "vitest";
import { degreesOf, fromNws, nwsCondition } from "./nws.ts";

describe("nws", () => {
  const periods = [
    { startTime: "2026-11-30T18:00:00-05:00", endTime: "2026-12-01T06:00:00-05:00", isDaytime: false, temperature: 37, temperatureUnit: "F", shortForecast: "Clear", windSpeed: "5 mph" },
    { startTime: "2026-12-01T06:00:00-05:00", endTime: "2026-12-01T18:00:00-05:00", isDaytime: true, temperature: 49, temperatureUnit: "F", shortForecast: "Mostly Sunny" },
    { startTime: "2026-12-01T18:00:00-05:00", endTime: "2026-12-02T06:00:00-05:00", isDaytime: false, temperature: 33, temperatureUnit: "F", shortForecast: "Chance Rain Showers" },
    { startTime: "2026-12-02T06:00:00-05:00", endTime: "2026-12-02T18:00:00-05:00", isDaytime: true, temperature: 45, temperatureUnit: "F", shortForecast: "Showers And Thunderstorms Likely" },
  ];

  it("pairs a gridpoint forecast's day with the night after it, the day's weather from its words", () => {
    const forecast = fromNws({ properties: { periods } });
    expect(forecast.days).toEqual([
      { date: "2026-11-30", low: 37, condition: "clear" },
      { date: "2026-12-01", high: 49, condition: "clear", low: 33 },
      { date: "2026-12-02", high: 45, condition: "thunder" },
    ]);
    expect([forecast.unit, forecast.windUnit, forecast.hours, forecast.now]).toEqual(["°F", "mph", [], undefined]);
  });

  it("reads an hourly forecast as hours, the days they make, and its first hour as the weather now", () => {
    const hour = (start: string, temperature: number, words: string, isDaytime = true) => ({
      startTime: `2026-12-01T${start}:00-05:00`,
      endTime: `2026-12-01T${start.replace(/^\d+/, (h) => String(Number(h) + 1).padStart(2, "0"))}:00-05:00`,
      isDaytime,
      temperature,
      temperatureUnit: "F",
      shortForecast: words,
      windSpeed: "10 mph",
      windDirection: "NW",
      relativeHumidity: { value: 64 },
      probabilityOfPrecipitation: { value: 20 },
    });
    const forecast = fromNws({ properties: { periods: [hour("13", 47, "Mostly Sunny"), hour("14", 48, "Rain Showers"), hour("19", 41, "Rain Showers", false)] } });
    expect(forecast.hours.map(({ time, temperature, condition, night }) => [time.slice(11, 13), temperature, condition, night])).toEqual([
      ["13", 47, "clear", undefined],
      ["14", 48, "showers", undefined],
      ["19", 41, "showers", true],
    ]);
    expect(forecast.days).toEqual([{ date: "2026-12-01", high: 48, low: 41, condition: "showers" }]);
    expect(forecast.now).toEqual({ time: "2026-12-01T13:00-05:00", temperature: 47, condition: "clear", windSpeed: 10, windDirection: 315, humidity: 64, rainChance: 20 });
  });

  it("reads a station's latest observation as the weather now, in °C and km/h", () => {
    const observation = { properties: { timestamp: "2026-12-01T18:51:00+00:00", textDescription: "Light Rain", temperature: { value: 7.2 }, windChill: { value: 4.1 }, windSpeed: { value: 18.4 }, windDirection: { value: 200 }, relativeHumidity: { value: 92.5 } } };
    expect(fromNws(observation)).toEqual({
      days: [],
      hours: [],
      now: { time: "2026-12-01T18:51:00+00:00", temperature: 7.2, feelsLike: 4.1, condition: "rain", windSpeed: 18.4, windDirection: 200, humidity: 92.5 },
      unit: "°C",
      windUnit: "km/h",
    });
  });

  it("reads a forecast's words, the most telling first, and a compass point as degrees", () => {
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
    expect([degreesOf("N"), degreesOf("ssw"), degreesOf("up")]).toEqual([0, 202.5, undefined]);
  });

  it("says what to import when the response has no periods", () => {
    expect(() => fromNws({ properties: {} })).toThrow("/gridpoints/");
  });
});
