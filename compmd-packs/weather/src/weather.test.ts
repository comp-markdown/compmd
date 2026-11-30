import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import { iconOf } from "./icons.ts";
import mount, { dayName, degrees } from "./weather.ts";

const FORECAST = {
  daily_units: { temperature_2m_max: "°C" },
  daily: { time: ["2026-12-01", "2026-12-02"], weather_code: [3, 61], temperature_2m_max: [6.4, 5.1], temperature_2m_min: [1.8, -2.3] },
};

/** Each day as it reads: its name, its high and low. */
const daysOf = (target: Element) => Array.from(target.querySelectorAll("li"), (day) => day.textContent);

/** How `lang` writes these, by the platform's own locale data, which differs between platforms. */
const weekday = (date: string, lang: string) => new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
const whole = (n: number, lang: string) => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(n);
const read = (lang: string) => [
  `${weekday("2026-12-01", lang)}${whole(6.4, lang)}°C / ${whole(1.8, lang)}°C`,
  `${weekday("2026-12-02", lang)}${whole(5.1, lang)}°C / ${whole(-2.3, lang)}°C`,
];

describe("weather", () => {
  it("draws a day a column, in the box's language, in a group labelled by its fallback, credited", () => {
    const shown = mountForTest(mount, { params: { forecast: FORECAST }, fallback: "Grey, then rain", lang: "en" });
    expect(daysOf(shown.target)).toEqual(read("en"));
    expect(daysOf(shown.target)[0]).toMatch(/^Tue/);
    expect(shown.target.querySelector('[role="group"]')?.getAttribute("aria-label")).toBe("Grey, then rain");
    expect(shown.target.querySelector("a")?.getAttribute("href")).toBe("https://open-meteo.com/");
    expect(shown.target.querySelectorAll("img[alt='']")).toHaveLength(2);
    shown.setLang("fr");
    expect(daysOf(shown.target)).toEqual(read("fr"));
    expect(daysOf(shown.target)[0]).toMatch(/^mar/);
    shown.destroy();
    expect(shown.target.childElementCount).toBe(0);
  });

  it("shows the first `days`, and follows a new forecast", () => {
    const shown = mountForTest(mount, { params: { forecast: FORECAST, days: 1 } });
    expect(daysOf(shown.target)).toHaveLength(1);
    shown.update({ forecast: FORECAST });
    expect(daysOf(shown.target)).toHaveLength(2);
    shown.destroy();
  });

  it("fails with what to import for a forecast without daily times, and draws again once given one", () => {
    const shown = mountForTest(mount, { params: { forecast: { hourly: {} } }, fallback: "Rain" });
    expect(shown.failures[0]).toContain("Open-Meteo's `daily`");
    shown.update({ forecast: FORECAST });
    expect(daysOf(shown.target)).toHaveLength(2);
    shown.destroy();
  });
});

describe("dayName and degrees", () => {
  it("write a weekday and a whole temperature as the language does, and a date or a dash for what isn't one", () => {
    expect([dayName("2026-12-06", "de"), dayName("someday", "en")]).toEqual([weekday("2026-12-06", "de"), "someday"]);
    expect(dayName("2026-12-06", "de")).toMatch(/^So/);
    expect([degrees(-3.7, "°C", "en"), degrees(1234.4, "°F", "de"), degrees(undefined, "°C", "en")]).toEqual([`${whole(-3.7, "en")}°C`, `${whole(1234.4, "de")}°F`, "–"]);
    expect(degrees(1234.4, "°F", "de")).toBe("1.234°F");
  });
});

describe("iconOf", () => {
  it("gives each WMO code Open-Meteo uses an icon, and the same one to the codes of one kind", () => {
    expect(iconOf(61)).toBe(iconOf(65));
    expect(iconOf(0)).not.toBe(iconOf(3));
    expect(iconOf(4)).toBe(iconOf(undefined));
  });
});
