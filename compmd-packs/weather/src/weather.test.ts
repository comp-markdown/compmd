import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import { iconOf } from "./icons.ts";
import mount, { dayName, degrees } from "./weather.ts";

const ROWS = [
  { date: "2026-12-01", condition: "overcast", high: 6.4, low: 1.8 },
  { date: "2026-12-02", condition: 61, high: 5.1, low: -2.3 },
];

/** A use's params, with the signature's defaults for what it leaves out. */
const use = (params: Record<string, unknown> = {}): Record<string, unknown> => ({ source: "rows", rows: ROWS, date: "date", condition: "condition", high: "high", low: "low", unit: "°C", ...params });

/** Each day as it reads: its name, its high and low. */
const daysOf = (target: Element) => Array.from(target.querySelectorAll("li"), (day) => day.textContent);

/** How `lang` writes these, by the platform's own locale data, which differs between platforms. */
const weekday = (date: string, lang: string) => new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
const whole = (n: number, lang: string) => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(n);
const read = (lang: string, unit = "°C") => [
  `${weekday("2026-12-01", lang)}${whole(6.4, lang)}${unit} / ${whole(1.8, lang)}${unit}`,
  `${weekday("2026-12-02", lang)}${whole(5.1, lang)}${unit} / ${whole(-2.3, lang)}${unit}`,
];

describe("weather", () => {
  it("draws a day a column, in the box's language, in a group labelled by its fallback, its icons decorative", () => {
    const shown = mountForTest(mount, { params: use(), fallback: "Grey, then rain", lang: "en" });
    expect(daysOf(shown.target)).toEqual(read("en"));
    expect(daysOf(shown.target)[0]).toMatch(/^Tue/);
    expect(shown.target.querySelector('[role="group"]')?.getAttribute("aria-label")).toBe("Grey, then rain");
    expect(shown.target.querySelectorAll("img[alt='']")).toHaveLength(2);
    expect(shown.target.querySelector("a")).toBeNull();
    shown.setLang("fr");
    expect(daysOf(shown.target)).toEqual(read("fr"));
    expect(daysOf(shown.target)[0]).toMatch(/^mar/);
    shown.destroy();
    expect(shown.target.childElementCount).toBe(0);
  });

  it("reads the fields the use names, with its unit, and shows the first `days`", () => {
    const named = ROWS.map(({ date, condition, high, low }) => ({ day: date, weather: condition, max: high, min: low }));
    const shown = mountForTest(mount, { params: use({ rows: named, date: "day", condition: "weather", high: "max", low: "min", unit: "°F" }), lang: "en" });
    expect(daysOf(shown.target)).toEqual(read("en", "°F"));
    shown.update(use({ days: 1 }));
    expect(daysOf(shown.target)).toHaveLength(1);
    shown.destroy();
  });
});

describe("weather from a service", () => {
  it("draws the service's days with the unit its response gives, and fails with what to import for data it can't read", () => {
    const forecast = { daily_units: { temperature_2m_max: "°F" }, daily: { time: ["2026-12-01"], weather_code: [61], temperature_2m_max: [40], temperature_2m_min: [30] } };
    const shown = mountForTest(mount, { params: use({ source: "open-meteo", forecast }), lang: "en" });
    expect(daysOf(shown.target)).toEqual([`${weekday("2026-12-01", "en")}40°F / 30°F`]);
    shown.update(use({ source: "nws", forecast: {} }));
    expect(shown.failures.at(-1)).toContain("/gridpoints/");
    shown.destroy();
  });
});

describe("dayName and degrees", () => {
  it("write a weekday and a whole temperature as the language does, and a date or a dash for what isn't one", () => {
    expect([dayName("2026-12-06", "de"), dayName("2026-12-06T09:00", "en"), dayName("someday", "en")]).toEqual([weekday("2026-12-06", "de"), weekday("2026-12-06", "en"), "someday"]);
    expect([degrees(-3.7, "°C", "en"), degrees(undefined, "°C", "en")]).toEqual([`${whole(-3.7, "en")}°C`, "–"]);
    expect(degrees(1234.4, "°F", "de")).toBe("1.234°F");
  });
});

describe("iconOf", () => {
  it("gives each condition its own icon, and none Meteocons' not-available", () => {
    expect(iconOf("rain")).not.toBe(iconOf("snow"));
    expect(iconOf(undefined)).not.toBe(iconOf("clear"));
  });
});
