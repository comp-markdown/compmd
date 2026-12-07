// The chords played with a capo, the song sounding as written, and the easy capo.
import { describe, expect, it } from "vitest";
import { easyCapo, withCapo, writtenCapo } from "./capo.ts";
import type { Song } from "./song.ts";
import { songOf } from "./song-reader.ts";

/** The chords of `song`'s first line. */
const chordsOf = (song: Song) => {
  const line = song.parts[0]?.lines[0];
  return line?.type === "lyrics" ? line.runs.map((run) => run.chord) : [];
};

describe("writtenCapo", () => {
  it("is the song's capo, or 0 when it has none or one that isn't a fret", () => {
    expect(writtenCapo(songOf("{capo: 3}"))).toBe(3);
    expect(writtenCapo(songOf("[C]La"))).toBe(0);
    expect(writtenCapo(songOf("{capo: none}"))).toBe(0);
  });
});

describe("withCapo", () => {
  it("plays each chord a semitone lower per fret, the key the shapes make and the capo shown", () => {
    const song = withCapo(songOf("{key: A}\n[A]La [E]la [F#m/C#]la"), 2);
    expect(chordsOf(song)).toEqual(["G", "D", "Em/B"]);
    expect([song.key, song.capo]).toEqual(["G", "2"]);
  });

  it("spells the shapes by the key they make", () => {
    expect(chordsOf(withCapo(songOf("{key: C}\n[C]La [G]la"), 2))).toEqual(["Bb", "F"]);
    expect(chordsOf(withCapo(songOf("{key: Bb}\n[Bb]La [Eb]la"), 1))).toEqual(["A", "D"]);
  });

  it("starts from the song's own capo: no capo raises its shapes, its own capo leaves them", () => {
    const song = songOf("{key: G}\n{capo: 2}\n[G]La [D]la");
    expect(chordsOf(withCapo(song, 0))).toEqual(["A", "E"]);
    expect([withCapo(song, 0).key, withCapo(song, 0).capo]).toEqual(["A", undefined]);
    expect(withCapo(song, 2)).toEqual(song);
  });
});

describe("easyCapo", () => {
  it("takes the capo whose shapes are the most open chords", () => {
    expect(easyCapo(songOf("{key: Bb}\n[Bb]La [Eb]la [F]la"))).toBe(1);
    expect(easyCapo(songOf("{key: Eb}\n[Eb]La [Ab]la [Bb]la [Cm]la"))).toBe(1);
  });

  it("takes the lowest of those that tie, no capo for a song in open chords", () => {
    expect(easyCapo(songOf("{key: G}\n[G]La [C]la [D]la [Em]la"))).toBe(0);
    expect(easyCapo(songOf("[N.C.]La"))).toBe(0);
  });
});
