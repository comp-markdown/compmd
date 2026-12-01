import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { initSync, PureExpression, PureExpressionError, tzdbVersion } from "./index.ts";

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
    const hours = new PureExpression('timestamp(text).getHours("Europe/Atlantis")', { text: "string" });
    const evaluated = hours.evaluate({ text: "2026-10-21T10:00:00Z" });
    expect("error" in evaluated && evaluated.error.message).toBe(
      "the time zone 'Europe/Atlantis' is unknown: name one as the tzdb does, such as \"Europe/Istanbul\", or by its offset, such as \"+02:00\"",
    );
    hours.free();
  });

  it("names a time zone from the processor's own tzdb, whose release it states", () => {
    const hours = new PureExpression('timestamp(text).getHours("Europe/Istanbul")', { text: "string" });
    expect(hours.evaluate({ text: "2026-10-21T10:00:00Z" })).toEqual({ value: 13 });
    hours.free();
    expect(tzdbVersion()).toMatch(/^\d{4}[a-z]$/);
  });

  it("refuses a variable's type that isn't one", () => {
    expect(() => new PureExpression("value", { value: "decimal" })).toThrow("`decimal` isn't a type of spec §7.3");
  });

  it("takes a variable that is one of the host's objects, its fields read as the expression reads them", () => {
    const types = [
      { id: "Task", label: "Task", fields: [
        { id: "name", label: "Name", type: "string" },
        { id: "project", label: "Project", type: "Project" },
      ] },
      { id: "Project", label: "Project", fields: [{ id: "owner", label: "Owner", type: "string" }] },
    ];
    const asked: string[] = [];
    const objectField = (type: string, id: string, field: string): unknown => {
      asked.push(`${type}.${field} of ${id}`);
      if (id === "t2") throw new Error("the list is offline");
      if (type === "Task" && field === "project") return { $object: "Project", id: "p1" };
      if (type === "Project" && field === "owner") return "Ana";
      return undefined;
    };
    const owner = new PureExpression("row.project.owner + ' / ' + row.name", { row: "Task" }, { types, objectField });
    expect(owner.resultType).toBe("string");
    expect(owner.evaluate({ row: { $object: "Task", id: "t1" } })).toEqual({ value: "Ana / " });
    expect(asked).toEqual(["Task.project of t1", "Project.owner of p1", "Task.name of t1"]);
    const failed = owner.evaluate({ row: { $object: "Task", id: "t2" } });
    expect("error" in failed && failed.error.message).toContain("the list is offline");
    owner.free();
    expect(() => new PureExpression("row.autor", { row: "Task" }, { types, objectField })).toThrow(PureExpressionError);
    expect(() => new PureExpression("1", {}, { types: [{ id: "map", label: "Map", fields: [] }], objectField })).toThrow("the host's object types are refused");
  });
});
