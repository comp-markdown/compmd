import { describe, expect, it } from "vitest";
import { isCurrent, type Plan } from "./plan.ts";

const plan = (version: number): Plan => ({ version, marks: [] });

describe("isCurrent", () => {
  it("draws a plan of the document's version, and one the server made after a later edit", () => {
    expect(isCurrent(plan(4), 4)).toBe(true);
    expect(isCurrent(plan(5), 4)).toBe(true);
  });

  it("doesn't draw a plan of a version before an edit, whose places are where the text was", () => {
    expect(isCurrent(plan(3), 4)).toBe(false);
  });
});
