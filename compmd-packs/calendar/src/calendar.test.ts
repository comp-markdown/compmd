import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import mount from "./calendar.ts";

const ROWS = [
  { date: "2026-03-14", title: "Opening night" },
  { date: "2026-03-28", end: "2026-03-29", title: "Spring walk" },
  { date: "2026-04-11", title: "Harbour clean-up" },
];

/** A use's params, with the signature's defaults for what it leaves out. */
const use = (params: Record<string, unknown> = {}): Record<string, unknown> => ({ rows: ROWS, date: "date", title: "title", months: 1, ...params });

const captions = (target: Element) => Array.from(target.querySelectorAll("caption"), (caption) => caption.textContent);
const listed = (target: Element) => Array.from(target.querySelectorAll("li"), (item) => item.textContent);
const marked = (target: Element) => Array.from(target.querySelectorAll("td.compmd-event"), (cell) => cell.textContent);

/** How `lang` writes these, by the platform's own locale data. */
const monthName = (date: string, lang: string) => new Intl.DateTimeFormat(lang, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
const dayName = (date: string, lang: string) => new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

describe("calendar", () => {
  it("shows the first event's month, its event days marked, and that month's events listed by date", () => {
    const shown = mountForTest(mount, { params: use(), fallback: "The season's dates", lang: "en" });
    expect(captions(shown.target)).toEqual([monthName("2026-03-01", "en")]);
    // Without `end`, each event is a day.
    expect(marked(shown.target)).toEqual(["14", "28"]);
    shown.update(use({ end: "end" }));
    expect(marked(shown.target)).toEqual(["14", "28", "29"]);
    expect(listed(shown.target)).toEqual([`${dayName("2026-03-14", "en")}Opening night`, expect.stringContaining("Spring walk")]);
    shown.destroy();
    expect(shown.target.childElementCount).toBe(0);
  });

  it("shows `months` months from `month`, in the box's language", () => {
    const shown = mountForTest(mount, { params: use({ end: "end", month: "2026-03", months: 2 }), lang: "fr" });
    expect(captions(shown.target)).toEqual([monthName("2026-03-01", "fr"), monthName("2026-04-01", "fr")]);
    expect(listed(shown.target)).toHaveLength(3);
    // French weeks start on Monday.
    expect(shown.target.querySelector("th")?.getAttribute("abbr")).toBe("lundi");
    shown.setLang("en-US");
    expect(captions(shown.target)[0]).toBe(monthName("2026-03-01", "en-US"));
    shown.destroy();
  });

  it("fails naming the row that has no date, and a month it can't read", () => {
    const shown = mountForTest(mount, { params: use({ rows: [{ date: "soon", title: "Later" }] }), lang: "en" });
    expect(shown.failures.at(-1)).toContain("row 1 has no date");
    shown.update(use({ month: "March" }));
    expect(shown.failures.at(-1)).toContain("`month` is March");
    shown.destroy();
  });
});
