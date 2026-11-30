import { describe, expect, it } from "vitest";
import { dateOf, eventsOf, eventsOn } from "./events.ts";

describe("eventsOf", () => {
  it("reads the fields a use names, by date, an event of one day ending where it starts", () => {
    const rows = [
      { day: "2026-03-28", last: "2026-03-29", topic: "Spring walk" },
      { day: "2026-03-14", last: "", topic: "Opening night" },
    ];
    expect(eventsOf(rows, { date: "day", title: "topic", end: "last" })).toEqual([
      { start: "2026-03-14", end: "2026-03-14", title: "Opening night" },
      { start: "2026-03-28", end: "2026-03-29", title: "Spring walk" },
    ]);
  });

  it("names the row without a date, or ending before it starts", () => {
    expect(() => eventsOf([{ date: "2026-03-14" }, { date: "soon" }], { date: "date", title: "title" })).toThrow("row 2 has no date in `date`");
    expect(() => eventsOf([{ date: "2026-03-14", end: "2026-03-13" }], { date: "date", title: "title", end: "end" })).toThrow("row 1's `end` isn't a date on or after its `date`");
  });
});

describe("dateOf and eventsOn", () => {
  it("take the day of a date or a date and time, and find an event on each of its days", () => {
    expect([dateOf("2026-03-14"), dateOf("2026-03-14T18:00"), dateOf("2026-02-30"), dateOf(20260314)]).toEqual(["2026-03-14", "2026-03-14", undefined, undefined]);
    const events = [{ start: "2026-03-28", end: "2026-03-29", title: "Spring walk" }];
    expect([eventsOn(events, "2026-03-29"), eventsOn(events, "2026-03-30")]).toEqual([events, []]);
  });
});
