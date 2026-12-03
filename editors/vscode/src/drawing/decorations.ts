// A plan's marks as VS Code's decorations ([a document drawn in the editor], decisions 2, 5 and 8), apart from VS Code's
// API so they are tested as data: text hidden by CSS (`hide`), text drawn before a place (`insert`, a `prefix` on
// each of its lines, a `replace`'s text, its range hidden), and a range in a style. A mark on the cursor's line's
// reveal lines gives way. `line` and `block` are never declared, so never planned.
//
// [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

import type { Mark, Span, Spot } from "./plan.ts";

/** One decoration: a range hidden, a text drawn at a place, or a range in a style. */
export type Decoration =
  | { readonly kind: "hidden"; readonly range: Span }
  | { readonly kind: "text"; readonly at: Spot; readonly text: string; readonly style: string }
  | { readonly kind: "styled"; readonly range: Span; readonly style: string; readonly wholeLine: boolean };

/** Whether `mark` gives way while the cursor is on `line`. */
const revealed = (mark: Mark, line: number): boolean => mark.reveal !== undefined && mark.reveal.first <= line && line <= mark.reveal.last;

/** The decorations of one mark. */
function decorationsOfMark(mark: Mark): Decoration[] {
  switch (mark.kind) {
    case "hide":
      return [{ kind: "hidden", range: mark.range }];
    case "replace":
      return [
        { kind: "hidden", range: mark.range },
        { kind: "text", at: mark.range.start, text: mark.text, style: mark.style },
      ];
    case "insert":
      return [{ kind: "text", at: mark.position, text: mark.text, style: mark.style }];
    case "prefix": {
      const lines = Array.from({ length: mark.lines.last - mark.lines.first + 1 }, (_, index) => mark.lines.first + index);
      return lines.map((line) => ({ kind: "text", at: { line, character: 0 }, text: mark.text, style: mark.style }));
    }
    case "style":
      return [{ kind: "styled", range: mark.range, style: mark.style, wholeLine: mark.wholeLine }];
    case "line":
    case "block":
      return [];
  }
}

/**
 * The decorations that draw `marks` while the cursor is on `cursorLine`: each mark's but those that give way on it.
 *
 * @example
 * decorationsOf([{ kind: "insert", position: { line: 2, character: 0 }, text: "│ ", style: "compmd.container.border" }], 0);
 * // [{ kind: "text", at: { line: 2, character: 0 }, text: "│ ", style: "compmd.container.border" }]
 */
export function decorationsOf(marks: readonly Mark[], cursorLine: number): Decoration[] {
  return marks.filter((mark) => !revealed(mark, cursorLine)).flatMap(decorationsOfMark);
}

/**
 * `text` as a decoration draws it: its spaces as no-break spaces, which keep their width. VS Code draws a `before`
 * attachment's text as HTML, where a run of spaces collapses to one, so a table's padding would be lost.
 */
export const shownText = (text: string): string => text.replaceAll(" ", " ");

/** The primitives VS Code draws: `insert`, `prefix` and `style`, and `hide` and `replace` by CSS when `hiding` is on (decision 8). */
export const primitivesDrawn = (hiding: boolean): string[] => ["insert", "prefix", "style", ...(hiding ? ["hide", "replace"] : [])];
