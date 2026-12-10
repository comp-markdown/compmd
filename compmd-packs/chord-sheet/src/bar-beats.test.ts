// Decision 4's table (docs/music-playback.md): each pattern and metre, and the beats of the bar it gives.
import { describe, expect, it } from "vitest";
import { barOf, metreOf } from "./bar-beats.ts";
import type { Stroke } from "./song.ts";

/** The strokes `{x_strum}` writes, as the reader reads them. */
function strokes(pattern: string): Stroke[] {
  const read: Stroke[] = [];
  let accent = false;
  for (const sign of pattern.replace(/\s/g, "")) {
    if (sign === ">") accent = true;
    else {
      read.push({ direction: sign === "D" ? "down" : sign === "U" ? "up" : "rest", accent });
      accent = false;
    }
  }
  return read;
}

/** A bar's beats in short: `D4` a quarter down, `U8` an eighth up, `-8` a rest, `>` an accent, `.` dotted. */
const shortly = (pattern: string | undefined, time: string) =>
  barOf(pattern === undefined ? undefined : strokes(pattern), metreOf(time))
    .map(({ stroke, value, dotted }) => `${stroke.accent ? ">" : ""}${stroke.direction === "down" ? "D" : stroke.direction === "up" ? "U" : "-"}${String(value)}${dotted ? "." : ""}`)
    .join(" ");

describe("a bar's beats", () => {
  it.each([
    ["D - D U", "4/4", "D4 -4 D4 U4"],
    ["D D U U D U D U", "4/4", "D8 D8 U8 U8 D8 U8 D8 U8"],
    [">D - D U D U", "3/4", ">D8 -8 D8 U8 D8 U8"],
    ["D DU", "3/4", "D4 D4 U4"],
    ["D DU", "4/4", "D1"],
    ["D - U D - U", "6/8", "D8 -8 U8 D8 -8 U8"],
    ["DUDUDUDUDUDUDUDU", "4/4", "D16 U16 D16 U16 D16 U16 D16 U16 D16 U16 D16 U16 D16 U16 D16 U16"],
    [undefined, "4/4", "D4 D4 D4 D4"],
  ])("plays %s in %s as %s", (pattern, time, beats) => {
    expect(shortly(pattern, time)).toBe(beats);
  });

  it("strums once, a dotted half, for a pattern that doesn't divide a bar of three beats", () => {
    expect(shortly("D D D D D", "3/4")).toBe("D2.");
    expect(shortly("D U D U", "6/8")).toBe("D2.");
  });

  it("strums a bar no note fills on its first beat, and rests on the others", () => {
    expect(shortly("D D D", "5/4")).toBe("D4 -4 -4 -4 -4");
  });

  it("strums each beat without a pattern, in the song's metre", () => {
    expect(shortly(undefined, "3/4")).toBe("D4 D4 D4");
    expect(shortly(undefined, "6/8")).toBe("D8 D8 D8 D8 D8 D8");
  });

  it("reads 4/4 without a metre, or for one that isn't", () => {
    expect([metreOf(undefined), metreOf("waltz"), metreOf("3/5"), metreOf(" 6 / 8 ")]).toEqual([
      { beats: 4, unit: 4 },
      { beats: 4, unit: 4 },
      { beats: 4, unit: 4 },
      { beats: 6, unit: 8 },
    ]);
  });
});
