// The cursor's steps on a drawn sheet: each place marks its chord and its line and scrolls the line into view, the next
// unmarks the last, and clearing unmarks both. The page test plays a real sheet.
import { describe, expect, it, vi } from "vitest";
import { CURSOR_CLASSES, SheetCursor } from "./sheet-cursor.ts";
import { sheetOf } from "./sheet.ts";
import { spanAt, barsOf } from "./song-bars.ts";
import { COMMON_TIME } from "./bar-beats.ts";
import { songOf } from "./song-reader.ts";

const SONG = "{title: Oh! Susanna}\n{soc}\n[F]Oh! Su[C]sanna,\noh [G7]don't you cry\n{eoc}";

/** The sheet of `SONG`, drawn, its lines' scrolling recorded. */
function drawn() {
  const sheet = document.body.appendChild(sheetOf(songOf(SONG), document));
  const scrolled = vi.fn();
  for (const line of sheet.querySelectorAll("[data-line]")) (line as HTMLElement).scrollIntoView = scrolled;
  return { sheet, scrolled, marked: (name: string) => [...sheet.querySelectorAll(`.${name}`)].map((element) => element.textContent) };
}

describe("the sheet's cursor", () => {
  it("marks the chord playing and its line, keeping the line in view", () => {
    const { sheet, scrolled, marked } = drawn();
    const cursor = new SheetCursor(sheet, true);
    cursor.show({ part: 0, line: 0, run: 1 });
    expect(marked(CURSOR_CLASSES.chord)).toEqual(["C"]);
    expect(marked(CURSOR_CLASSES.line)).toEqual(["FOh! SuCsanna,"]);
    expect(scrolled).toHaveBeenCalledWith({ block: "nearest", behavior: "smooth" });
  });

  it("moves on, unmarking the last, and clears", () => {
    const { sheet, marked } = drawn();
    const cursor = new SheetCursor(sheet, false);
    cursor.show({ part: 0, line: 0, run: 0 });
    cursor.show({ part: 0, line: 1, run: 1 });
    expect([marked(CURSOR_CLASSES.chord), marked(CURSOR_CLASSES.line)]).toEqual([["G7"], [expect.stringMatching(/^\s?oh G7don't you cry$/u)]]);
    cursor.clear();
    expect([marked(CURSOR_CLASSES.chord), marked(CURSOR_CLASSES.line)]).toEqual([[], []]);
  });

  it("finds each bar's chord from the beat the synth plays", () => {
    const bars = barsOf(songOf(SONG), COMMON_TIME);
    expect([spanAt(bars, 0, 3)?.chord, spanAt(bars, 2, 0)?.chord, spanAt(bars, 3, 0)]).toEqual(["F", "G7", undefined]);
  });
});
