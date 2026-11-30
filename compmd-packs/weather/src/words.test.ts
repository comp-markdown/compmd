import { describe, expect, it } from "vitest";
import { clockOf, dayName, degrees, labelsFor, percent } from "./words.ts";

/** How `lang` writes these, by the platform's own locale data. */
const weekday = (date: string, lang: string) => new Intl.DateTimeFormat(lang, { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
const whole = (n: number, lang: string) => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(n);

describe("the words", () => {
  it("write a weekday and a whole temperature as the language does, and a date or a dash for what isn't one", () => {
    expect([dayName("2026-12-06", "de"), dayName("2026-12-06T09:00", "en"), dayName("someday", "en")]).toEqual([weekday("2026-12-06", "de"), weekday("2026-12-06", "en"), "someday"]);
    expect([degrees(-3.7, "°C", "en"), degrees(undefined, "°C", "en")]).toEqual([`${whole(-3.7, "en")}°C`, "–"]);
    expect(degrees(1234.4, "°F", "de")).toBe("1.234°F");
  });

  it("write a time's clock in the place's time it is written in, whatever its offset", () => {
    const de = (hour: number, minute = 0) => new Intl.DateTimeFormat("de", { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(1970, 0, 1, hour, minute)));
    expect(clockOf("2026-12-01T07:58+01:00", "de", true)).toBe(de(7, 58));
    expect(clockOf("2026-12-01T16:01", "de", true)).toBe(de(16, 1));
    expect(clockOf("soon", "de")).toBe("soon");
  });

  it("write a percentage as the language does, and the labels in the languages the pack knows, English for others", () => {
    expect(percent(82, "en")).toBe("82%");
    expect(labelsFor("de-AT").humidity).toBe("Luftfeuchtigkeit");
    expect(labelsFor("ja").sunrise).toBe("Sunrise");
  });
});
