import { describe, expect, it } from "vitest";
import { decorationsOf, primitivesDrawn, shownText } from "./decorations.ts";
import type { Mark } from "./plan.ts";

const at = (line: number, character: number) => ({ line, character });
const span = (line: number, from: number, to: number) => ({ start: at(line, from), end: at(line, to) });

describe("decorationsOf", () => {
  it("hides, draws text before a place and styles, a replace as its range hidden and its text before it", () => {
    const marks: Mark[] = [
      { kind: "hide", range: span(0, 0, 3) },
      { kind: "replace", range: span(1, 0, 2), text: "◎ ", style: "compmd.heading.2" },
      { kind: "insert", position: at(2, 4), text: "  ", style: "compmd.table.border" },
      { kind: "style", range: span(3, 0, 5), style: "compmd.param", wholeLine: false },
    ];
    expect(decorationsOf(marks, -1)).toEqual([
      { kind: "hidden", range: span(0, 0, 3) },
      { kind: "hidden", range: span(1, 0, 2) },
      { kind: "text", at: at(1, 0), text: "◎ ", style: "compmd.heading.2" },
      { kind: "text", at: at(2, 4), text: "  ", style: "compmd.table.border" },
      { kind: "styled", range: span(3, 0, 5), style: "compmd.param", wholeLine: false },
    ]);
  });

  it("draws a prefix at the start of each of its lines", () => {
    const prefix: Mark = { kind: "prefix", lines: { first: 4, last: 6 }, text: "│ ", style: "compmd.container.border" };
    expect(decorationsOf([prefix], -1).map((decoration) => decoration.kind === "text" && decoration.at)).toEqual([at(4, 0), at(5, 0), at(6, 0)]);
  });

  it("leaves out a mark while the cursor is on one of its reveal lines", () => {
    const heading: Mark = { kind: "replace", range: span(2, 0, 2), text: "◎ ", style: "compmd.heading.2", reveal: { first: 2, last: 2 } };
    const table: Mark = { kind: "insert", position: at(5, 1), text: " ", style: "compmd.table.border", reveal: { first: 4, last: 6 } };
    expect(decorationsOf([heading, table], 2)).toHaveLength(1);
    expect(decorationsOf([heading, table], 5)).toHaveLength(2);
    expect(decorationsOf([heading, table], 3)).toHaveLength(3);
  });

  it("draws nothing for a line or a block, which VS Code never declares", () => {
    const marks: Mark[] = [
      { kind: "line", line: 1, above: true, segments: [{ text: "rust", style: "compmd.code.language" }] },
      { kind: "block", lines: { first: 2, last: 3 }, rows: [] },
    ];
    expect(decorationsOf(marks, -1)).toEqual([]);
  });
});

describe("shownText", () => {
  it("keeps a table's padding: every space a no-break space, which HTML doesn't collapse", () => {
    expect(shownText("│ ")).toBe("│ ");
    expect(shownText("     ")).toBe(" ".repeat(5));
    expect(shownText("H1")).toBe("H1");
  });
});

describe("primitivesDrawn", () => {
  it("is insert, prefix and style, with hide and replace only when hiding by CSS is on", () => {
    expect(primitivesDrawn(true)).toEqual(["insert", "prefix", "style", "hide", "replace"]);
    expect(primitivesDrawn(false)).toEqual(["insert", "prefix", "style"]);
  });
});
