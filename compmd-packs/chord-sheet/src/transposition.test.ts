// Moving chords and keys by semitones, and how their notes are spelled.
import { describe, expect, it } from "vitest";
import { isFlatKey, transposeChord, transposeKey } from "./transposition.ts";

describe("transposeChord", () => {
  it("moves the root and keeps the quality", () => {
    expect(transposeChord("Am7", 2, undefined)).toBe("Bm7");
    expect(transposeChord("Csus4", 7, undefined)).toBe("Gsus4");
    expect(transposeChord("Gmaj9", -2, undefined)).toBe("Fmaj9");
  });

  it("moves the bass after a slash", () => {
    expect(transposeChord("G/B", 2, undefined)).toBe("A/C#");
    expect(transposeChord("G/B", 3, true)).toBe("Bb/D");
  });

  it("spells with flats or sharps as asked, else as the chord was written", () => {
    expect(transposeChord("C", 1, true)).toBe("Db");
    expect(transposeChord("C", 1, false)).toBe("C#");
    expect(transposeChord("Eb", 2, undefined)).toBe("F");
    expect(transposeChord("Eb", 1, undefined)).toBe("E");
    expect(transposeChord("Bb", 1, undefined)).toBe("B");
    expect(transposeChord("Ab", 2, undefined)).toBe("Bb");
    expect(transposeChord("F#m", 1, undefined)).toBe("Gm");
    expect(transposeChord("F#m", 2, undefined)).toBe("G#m");
  });

  it("wraps around the octave, both ways", () => {
    expect(transposeChord("B", 1, undefined)).toBe("C");
    expect(transposeChord("C", -1, undefined)).toBe("B");
    expect(transposeChord("D", 14, undefined)).toBe("E");
    expect(transposeChord("D", -14, undefined)).toBe("C");
  });

  it("keeps what isn't a chord, and every chord at 0", () => {
    expect(transposeChord("N.C.", 2, undefined)).toBe("N.C.");
    expect(transposeChord("riff", 2, undefined)).toBe("riff");
    expect(transposeChord("Bb", 0, false)).toBe("Bb");
  });
});

describe("transposeKey", () => {
  it("moves a key, written as keys usually are", () => {
    expect(transposeKey("G", 3)).toBe("Bb");
    expect(transposeKey("C", 1)).toBe("Db");
    expect(transposeKey("C", 6)).toBe("F#");
    expect(transposeKey("Em", 2)).toBe("F#m");
    expect(transposeKey("Em", -2)).toBe("Dm");
    expect(transposeKey("Am", 1)).toBe("Bbm");
  });

  it("keeps a key that isn't a note", () => {
    expect(transposeKey("Dorian", 2)).toBe("Dorian");
  });
});

describe("isFlatKey", () => {
  it("is true for the flat keys, by their name or by a flat in it", () => {
    for (const key of ["F", "Bb", "Eb", "Ab", "Db", "Dm", "Gm", "Cm", "Fm", "Bbm"]) expect(isFlatKey(key)).toBe(true);
    for (const key of ["C", "G", "D", "A", "E", "B", "F#", "Am", "Em", "F#m"]) expect(isFlatKey(key)).toBe(false);
  });
});
