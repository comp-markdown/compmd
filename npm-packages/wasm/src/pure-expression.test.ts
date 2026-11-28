import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { initSync, PureExpression, PureExpressionError } from "./index.ts";

beforeAll(() => {
  initSync({ module: readFileSync(join(import.meta.dirname, "../pkg/compmd_wasm_bg.wasm")) });
});

describe("PureExpression", () => {
  it("is compiled once and evaluated for each value", () => {
    const read = new PureExpression('text.trim().lowerAscii().captures("^([0-9.]+)\\\\s*(mi|km)$").optFlatMap(g, md.parseNumber(g[0]).optMap(n, g[1] == "km" ? n / 1.609344 : n))', { text: "string" });
    expect(read.resultType).toBe("optional(double)");
    expect(read.evaluate({ text: "7.5 mi" })).toEqual({ value: 7.5 });
    expect(read.evaluate({ text: "soon" })).toEqual({ value: null });
    read.free();
    const show = new PureExpression('"%d:%02d".format([int(value) / 60, int(value) % 60])', { value: "number" });
    expect(show.evaluate({ value: 65 })).toEqual({ value: "1:05" });
    show.free();
  });

  it("throws the F024 of what isn't pure, at its column", () => {
    const refused = (): PureExpression => new PureExpression("value + md.doc.offset", { value: "number" });
    expect(refused).toThrow(PureExpressionError);
    try {
      refused();
    } catch (error) {
      const { code, message, range } = (error as PureExpressionError).diagnostic;
      expect({ code, message, column: range.start.column }).toEqual({
        code: "F024",
        message: "a pure expression reads only its own variables, not md",
        column: 9,
      });
    }
  });

  it("gives an evaluation's error as its F024", () => {
    const hours = new PureExpression('timestamp(text).getHours("Europe/Berlin")', { text: "string" });
    const evaluated = hours.evaluate({ text: "2026-10-21T10:00:00Z" });
    expect("error" in evaluated && evaluated.error.message).toBe("a pure expression names a time zone by its offset, such as \"+02:00\", not 'Europe/Berlin'");
    hours.free();
  });

  it("refuses a variable's type that isn't one", () => {
    expect(() => new PureExpression("value", { value: "decimal" as "number" })).toThrow("`decimal` isn't a type of spec §7.3");
  });
});
