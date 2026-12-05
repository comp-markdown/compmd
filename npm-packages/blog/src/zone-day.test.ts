import { describe, expect, it } from "vitest";
import { isTimeZone, zoneDay } from "./zone-day.ts";

describe("zoneDay", () => {
  it("gives the day a moment falls on in a time zone", () => {
    expect(zoneDay("2026-12-05T22:30:00Z", "UTC")).toBe("2026-12-05");
    expect(zoneDay("2026-12-05T22:30:00Z", "Europe/Istanbul")).toBe("2026-12-06");
    expect(zoneDay("2026-12-05T03:00:00Z", "America/Los_Angeles")).toBe("2026-12-04");
  });

  it("knows a time zone from a name that isn't one", () => {
    expect(isTimeZone("Europe/Istanbul")).toBe(true);
    expect(isTimeZone("UTC")).toBe(true);
    expect(isTimeZone("Mars/Olympus")).toBe(false);
  });
});
