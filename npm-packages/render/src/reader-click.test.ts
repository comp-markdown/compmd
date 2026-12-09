import { describe, expect, it } from "vitest";
import { hasReaderClick } from "./reader-click.ts";

/** A window whose reader clicked, or didn't, as far as its `navigator` says. */
const windowWith = (isActive: boolean | undefined): Window => {
  const navigator = isActive === undefined ? {} : { userActivation: { isActive } };
  return { navigator } as unknown as Window;
};

describe("hasReaderClick", () => {
  it("is the window's transient user activation, and false where the browser can't say", () => {
    expect(hasReaderClick(windowWith(true))).toBe(true);
    expect(hasReaderClick(windowWith(false))).toBe(false);
    expect(hasReaderClick(windowWith(undefined))).toBe(false);
  });
});
