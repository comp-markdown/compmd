// The bars a song plays: each chord a bar in order, the pattern its part's or the song's, a grid's bars as written,
// and the chorus again where `{chorus}` is.
import { describe, expect, it } from "vitest";
import { COMMON_TIME, metreOf } from "./bar-beats.ts";
import { barsOf } from "./song-bars.ts";
import { songOf } from "./song-reader.ts";

/** Each bar of `text` in short: its chord, and its beats' strokes (`D`, `U`, `-`). */
const shortly = (text: string, time?: string) =>
  barsOf(songOf(text), metreOf(time))
    .flat()
    .map(({ chord, beats }) => `${chord} ${beats.map(({ stroke }) => (stroke.direction === "down" ? "D" : stroke.direction === "up" ? "U" : "-")).join("")}`);

/** The chords of `text`'s bars, each bar's spans together. */
const spansOf = (text: string) => barsOf(songOf(text), COMMON_TIME).map((bar) => bar.map(({ chord, place, beats }) => [chord, place, beats.map(({ value }) => value)]));

describe("a song's bars", () => {
  it("plays each chord of a line a bar, in order, where it is on the sheet", () => {
    const bars = barsOf(songOf("{title: Amazing Grace}\n\nA[G]mazing [G7]grace\nhow [C]sweet"), COMMON_TIME).flat();
    expect(bars.map(({ chord, place }) => [chord, place])).toEqual([
      ["G", { part: 0, line: 0, run: 1 }],
      ["G7", { part: 0, line: 0, run: 2 }],
      ["C", { part: 0, line: 1, run: 1 }],
    ]);
  });

  it("strums the song's pattern, under its heading, in every part", () => {
    expect(shortly("{x_strum: D - D U}\n[G]one\n{soc}\n[C]two\n{eoc}")).toEqual(["G D-DU", "C D-DU"]);
  });

  it("strums a part's own pattern, at its top, in that part", () => {
    expect(shortly("{x_strum: D - D U}\n[G]one\n{soc}\n{x_strum: D D D D D D D D}\n[C]two\n{eoc}\n[D]three")).toEqual(["G D-DU", "C DDDDDDDD", "D D-DU"]);
  });

  it("strums each beat of the song's metre without a pattern", () => {
    expect(shortly("[G]one", "3/4")).toEqual(["G DDD"]);
  });

  it("plays the last chorus again where {chorus} is", () => {
    const text = "{soc}\n[F]Oh! Su[C]sanna\n{eoc}\n{sov}\n[G]verse\n{chorus}\n[D]after\n{eov}";
    expect(shortly(text).map((bar) => bar.split(" ")[0])).toEqual(["F", "C", "G", "F", "C", "D"]);
    expect(barsOf(songOf(text), COMMON_TIME)[3]?.[0]?.place).toEqual({ part: 0, line: 0, run: 0 });
  });

  it("plays a grid's bars as written, chords sharing a bar, % the bar before again", () => {
    const place = { part: 0, line: 0 };
    const shared = [
      ["C", place, [2]],
      ["G", place, [2]],
    ];
    expect(spansOf("{start_of_grid}\n| G . . . | C . G . | % |\n{end_of_grid}")).toEqual([[["G", place, [1]]], shared, shared]);
  });
});
