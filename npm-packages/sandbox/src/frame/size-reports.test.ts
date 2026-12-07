import { describe, expect, it } from "vitest";
import { SizeReports, type Size } from "./size-reports.ts";

const tall: Size = { width: 861, height: 491 };
const short: Size = { width: 861, height: 451 };

describe("SizeReports", () => {
  it("reports each new size, and none twice", () => {
    const reports = new SizeReports();
    expect(reports.next(short, true)).toEqual(short);
    expect(reports.next(short, false)).toBeUndefined();
    expect(reports.next(tall, false)).toEqual(tall);
  });

  it("keeps the larger of two sizes the frame's own layout flips between", () => {
    const reports = new SizeReports();
    reports.next(short, true);
    reports.next(tall, false);
    expect(reports.next(short, false)).toBeUndefined();
    expect(reports.next(tall, false)).toBeUndefined();
    expect(reports.next(short, false)).toBeUndefined();
  });

  it("reports the larger when the flip lands on the smaller", () => {
    const reports = new SizeReports();
    reports.next(tall, true);
    reports.next(short, false);
    expect(reports.next(tall, false)).toEqual(tall);
    expect(reports.next(short, false)).toBeUndefined();
    expect(reports.next(tall, false)).toBeUndefined();
  });

  it("keeps the largest width and height of a flip whose sizes differ in both", () => {
    const reports = new SizeReports();
    const wide = { width: 900, height: 400 };
    reports.next(wide, true);
    reports.next(tall, false);
    expect(reports.next(wide, false)).toEqual({ width: 900, height: 491 });
    expect(reports.next(tall, false)).toBeUndefined();
    expect(reports.next(wide, false)).toBeUndefined();
  });

  it("reports a size it went back to once the content changed, as a table folded again", () => {
    const reports = new SizeReports();
    reports.next(short, true);
    reports.next(tall, true);
    expect(reports.next(short, true)).toEqual(short);
  });

  it("reports again after a flip once the content changes", () => {
    const reports = new SizeReports();
    reports.next(short, true);
    reports.next(tall, false);
    reports.next(short, false);
    expect(reports.next(short, true)).toEqual(short);
  });
});
