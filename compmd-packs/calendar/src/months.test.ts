import { describe, expect, it } from "vitest";
import { firstDayOf, monthOf, monthsFrom, weekFrom, weekdayOf, weeksOf } from "./months.ts";

describe("monthOf and monthsFrom", () => {
  it("read a month as 2026-03, and count months on across a year's end", () => {
    expect([monthOf("2026-03"), monthOf("2026-13"), monthOf("March")]).toEqual([{ year: 2026, month: 3 }, undefined, undefined]);
    expect(monthsFrom({ year: 2026, month: 11 }, 3)).toEqual([
      { year: 2026, month: 11 },
      { year: 2026, month: 12 },
      { year: 2027, month: 1 },
    ]);
    expect(monthsFrom({ year: 2026, month: 3 }, 0)).toHaveLength(1);
  });
});

describe("weeksOf", () => {
  it("lays a month out in weeks from the day they start on, blank before its first day and after its last", () => {
    // March 2026 starts on a Sunday and has 31 days.
    expect(weekdayOf("2026-03-01")).toBe(7);
    const fromMonday = weeksOf({ year: 2026, month: 3 }, 1);
    expect(fromMonday[0]).toEqual([undefined, undefined, undefined, undefined, undefined, undefined, "2026-03-01"]);
    expect(fromMonday.at(-1)).toEqual(["2026-03-30", "2026-03-31", undefined, undefined, undefined, undefined, undefined]);
    const fromSunday = weeksOf({ year: 2026, month: 3 }, 7);
    expect(fromSunday[0]?.[0]).toBe("2026-03-01");
    expect(fromSunday).toHaveLength(5);
    // February 2027 has 28 days.
    expect(weeksOf({ year: 2027, month: 2 }, 1).flat().filter(Boolean)).toHaveLength(28);
  });
});

describe("firstDayOf and weekFrom", () => {
  it("start a week where the language does, Monday without week data, and name its seven days in order", () => {
    expect(firstDayOf("fr")).toBe(1);
    expect([1, 7]).toContain(firstDayOf("en-US"));
    expect(firstDayOf("not a tag")).toBe(1);
    expect(weekFrom(7).map(weekdayOf)).toEqual([7, 1, 2, 3, 4, 5, 6]);
  });
});
