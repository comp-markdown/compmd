import { describe, expect, it } from "vitest";
import { showsInlayHints } from "./inlay-hints.ts";

describe("showsInlayHints", () => {
  it.each(["on", "onUnlessPressed"])("is true for %s: shown while no key is held", (enabled) => {
    expect(showsInlayHints(enabled)).toBe(true);
  });

  it.each(["off", "offUnlessPressed", undefined])("is false for %s", (enabled) => {
    expect(showsInlayHints(enabled)).toBe(false);
  });
});
