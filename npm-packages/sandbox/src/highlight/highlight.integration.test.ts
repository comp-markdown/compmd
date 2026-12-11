// Every grammar the sandbox lists, loaded for real: seconds of work, so not a unit test.
import type { CodeLines } from "@compmd/render";
import { describe, expect, it } from "vitest";
import { shikiHighlight } from "./highlight.ts";
import { LANGUAGE_NAMES } from "./languages.ts";

/** `lines` as the text they are of. */
const textOf = (lines: CodeLines | undefined) => (lines ?? []).map((line) => line.map(({ text }) => text).join("")).join("\n");

describe("shikiHighlight", () => {
  it("loads and gives every language it lists, with the JavaScript engine", { timeout: 30_000 }, async () => {
    const highlight = shikiHighlight();
    const given = await Promise.all(LANGUAGE_NAMES.map(async (name) => [name, await highlight("x = 1\ny", name)] as const));
    expect(given.filter(([, lines]) => textOf(lines) !== "x = 1\ny").map(([name]) => name)).toEqual([]);
  });
});
