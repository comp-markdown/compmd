import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import { iconOf } from "./icons.ts";
import mount from "./weather.ts";

const ROWS = [
  { date: "2026-12-01", condition: "overcast", high: 6.4, low: 1.8 },
  { date: "2026-12-02", condition: 61, high: 5.1, low: -2.3 },
];

/** A use's params, with the signature's defaults for what it leaves out. */
const use = (params: Record<string, unknown> = {}): Record<string, unknown> => ({
  view: "daily",
  source: "rows",
  rows: ROWS,
  date: "date",
  condition: "condition",
  high: "high",
  low: "low",
  time: "time",
  temperature: "temperature",
  unit: "°C",
  hours: 12,
  ...params,
});

/** Each day or hour as it reads. */
const itemsOf = (target: Element) => Array.from(target.querySelectorAll("li"), (item) => item.textContent);

/** How `lang` writes these, by the platform's own locale data, which differs between platforms. */
const weekday = (date: string, lang: string) => new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
const whole = (n: number, lang: string) => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(n);
const clock = (hour: number, lang: string) => new Intl.DateTimeFormat(lang, { hour: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(1970, 0, 1, hour)));
const read = (lang: string, unit = "°C") => [
  `${weekday("2026-12-01", lang)}${whole(6.4, lang)}${unit} / ${whole(1.8, lang)}${unit}`,
  `${weekday("2026-12-02", lang)}${whole(5.1, lang)}${unit} / ${whole(-2.3, lang)}${unit}`,
];

describe("the daily view", () => {
  it("draws a day a column, in the box's language, in a group labelled by its fallback, its icons decorative", () => {
    const shown = mountForTest(mount, { params: use(), fallback: "Grey, then rain", lang: "en" });
    expect(itemsOf(shown.target)).toEqual(read("en"));
    expect(shown.target.querySelector('[role="group"]')?.getAttribute("aria-label")).toBe("Grey, then rain");
    expect(shown.target.querySelectorAll("img[alt='']")).toHaveLength(2);
    shown.setLang("fr");
    expect(itemsOf(shown.target)).toEqual(read("fr"));
    shown.destroy();
    expect(shown.target.childElementCount).toBe(0);
  });

  it("reads the fields the use names, with its unit, and shows the first `days`", () => {
    const named = ROWS.map(({ date, condition, high, low }) => ({ day: date, weather: condition, max: high, min: low }));
    const shown = mountForTest(mount, { params: use({ rows: named, date: "day", condition: "weather", high: "max", low: "min", unit: "°F" }), lang: "en" });
    expect(itemsOf(shown.target)).toEqual(read("en", "°F"));
    shown.update(use({ days: 1 }));
    expect(itemsOf(shown.target)).toHaveLength(1);
    shown.destroy();
  });
});

/** An Open-Meteo response with the weather now, hours from midnight, and today. */
const OPEN_METEO = {
  current_units: { temperature_2m: "°C", wind_speed_10m: "km/h" },
  current: { time: "2026-12-01T13:15", temperature_2m: 6.2, apparent_temperature: 3.1, relative_humidity_2m: 81, weather_code: 2, wind_speed_10m: 18, wind_direction_10m: 270, is_day: 1 },
  hourly: { time: Array.from({ length: 24 }, (_, h) => `2026-12-01T${String(h).padStart(2, "0")}:00`), temperature_2m: Array.from({ length: 24 }, (_, h) => h / 2), weather_code: Array.from({ length: 24 }, () => 61), precipitation_probability: Array.from({ length: 24 }, (_, h) => (h === 14 ? 40 : 0)), is_day: Array.from({ length: 24 }, (_, h) => (h >= 8 && h < 17 ? 1 : 0)) },
  daily: { time: ["2026-12-01"], weather_code: [61], temperature_2m_max: [7], temperature_2m_min: [1], sunrise: ["2026-12-01T07:58"], sunset: ["2026-12-01T16:01"], precipitation_probability_max: [60] },
};

describe("the hourly view", () => {
  it("draws `hours` hours from the hour now, each its clock, icon and temperature, and its chance of rain when there is one", () => {
    const shown = mountForTest(mount, { params: use({ view: "hourly", source: "open-meteo", forecast: OPEN_METEO, hours: 3 }), lang: "en" });
    expect(itemsOf(shown.target)).toEqual([`${clock(13, "en")}${whole(6.5, "en")}°C`, `${clock(14, "en")}7°C40%`, `${clock(15, "en")}${whole(7.5, "en")}°C`]);
    shown.destroy();
  });

  it("draws a night's hour with a night's icon", () => {
    const shown = mountForTest(mount, { params: use({ view: "hourly", source: "open-meteo", forecast: { ...OPEN_METEO, current: undefined, hourly: { ...OPEN_METEO.hourly, weather_code: Array.from({ length: 24 }, () => 0) } }, hours: 1 }), lang: "en" });
    expect(shown.target.querySelector("img")?.getAttribute("src")).toBe(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(iconOf("clear", true))}`);
    shown.destroy();
  });
});

describe("the now and today views", () => {
  it("draws the weather now small: its icon, the temperature now, today's high and low", () => {
    const shown = mountForTest(mount, { params: use({ view: "now", source: "open-meteo", forecast: OPEN_METEO }), fallback: "Now: 6°C, cloudy", lang: "en" });
    expect(shown.target.textContent).toBe("6°C7°C / 1°C");
    expect(shown.target.querySelector('[role="group"]')?.getAttribute("aria-label")).toBe("Now: 6°C, cloudy");
    shown.destroy();
  });

  it("draws today large, its details labelled in the box's language, the wind's arrow the way it blows", () => {
    const shown = mountForTest(mount, { params: use({ view: "today", source: "open-meteo", forecast: OPEN_METEO }), lang: "fr" });
    const text = shown.target.textContent;
    for (const part of ["Ressenti", "Vent", "18 km/h", "Humidité", "Risque de pluie", "Lever du soleil", "Coucher du soleil"]) expect(text).toContain(part);
    const arrow = shown.target.querySelector<HTMLElement>("[aria-hidden='true']");
    expect(arrow?.style.transform).toBe("rotate(90deg)");
    shown.destroy();
  });

  it("leaves out a detail the source doesn't give, and fails with what to import for a view it can't show", () => {
    const shown = mountForTest(mount, { params: use({ view: "today", rows: [{ temperature: 4, condition: "rain", humidity: 90 }] }), lang: "en" });
    expect(shown.target.textContent).toContain("Humidity");
    expect(shown.target.textContent).not.toContain("Wind");
    shown.update(use({ view: "hourly", source: "nws", forecast: { properties: { periods: [] } } }));
    expect(shown.failures.at(-1)).toContain("The hourly view needs a gridpoint's hourly forecast");
    shown.destroy();
  });
});

describe("iconOf", () => {
  it("gives each condition its own icon, a night's where the sky differs, and none Meteocons' not-available", () => {
    expect(iconOf("rain")).not.toBe(iconOf("snow"));
    expect(iconOf("clear", true)).not.toBe(iconOf("clear"));
    expect(iconOf("rain", true)).toBe(iconOf("rain"));
    expect(iconOf(undefined)).not.toBe(iconOf("clear"));
  });
});
