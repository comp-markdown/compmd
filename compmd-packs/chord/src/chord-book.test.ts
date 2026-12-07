import { describe, expect, it } from "vitest";
import { chordNamed } from "./chord-book.ts";

describe("chordNamed", () => {
  it("finds a chord however its quality is spelled", () => {
    const am7 = chordNamed("Am7", "guitar", 0);
    expect(am7.title).toBe("Am7");
    expect(am7.voicings[0]?.frets).toEqual([-1, 0, 2, 0, 1, 0]);
    expect(chordNamed("Amin7", "guitar", 0).voicings).toEqual(am7.voicings);
    expect(chordNamed("A-7", "guitar", 0).voicings).toEqual(am7.voicings);
  });

  it("finds a major and a minor chord, and one on a sharp or flat root", () => {
    expect(chordNamed("C", "guitar", 0).voicings[0]?.frets).toEqual([-1, 3, 2, 0, 1, 0]);
    expect(chordNamed("Em", "guitar", 0).voicings[0]?.frets).toEqual([0, 2, 2, 0, 0, 0]);
    expect(chordNamed("F#m", "guitar", 0).voicings).toEqual(chordNamed("Gbm", "guitar", 0).voicings);
    expect(chordNamed("Db", "ukulele", 0).voicings).toEqual(chordNamed("C#", "ukulele", 0).voicings);
  });

  it("finds a slash chord by its bass", () => {
    expect(chordNamed("C/E", "guitar", 0).voicings[0]?.frets[0]).toBe(0);
    expect(chordNamed("D/F#", "guitar", 0).title).toBe("D/F#");
  });

  it("transposes, naming the chord it moves to", () => {
    const a = chordNamed("G", "ukulele", 2);
    expect(a.title).toBe("A");
    expect(a.voicings).toEqual(chordNamed("A", "ukulele", 0).voicings);
    expect(chordNamed("Am", "guitar", -2).voicings).toEqual(chordNamed("Gm", "guitar", 0).voicings);
  });

  it("draws the ukulele's own voicings", () => {
    expect(chordNamed("C", "ukulele", 0).voicings[0]?.frets).toEqual([0, 0, 0, 3]);
  });

  it("fails on a name it can't read, and on a chord chords-db hasn't", () => {
    expect(() => chordNamed("Harbour", "guitar", 0)).toThrow(/isn't a chord name/);
    expect(() => chordNamed("C/F#", "guitar", 0)).toThrow(/chords-db has no guitar voicing of C\/F#/);
  });
});
