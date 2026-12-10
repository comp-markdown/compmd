// The alphaTex a sheet plays, checked against what alphaTab makes of it: its bars, its strums down and up, its accents,
// its rests, and the beat its MIDI names at a tick.
import { midi } from "@comp-markdown/guitar-player";
import { describe, expect, it } from "vitest";
import { COMMON_TIME, metreOf } from "./bar-beats.ts";
import { midiOf } from "./player.ts";
import { barsOf } from "./song-bars.ts";
import { songOf } from "./song-reader.ts";
import { DEFAULT_TEMPO, songTex, tempoOf } from "./song-tex.ts";

/** C (x32010) and G (320003), the only chords known; any other rests. */
const FRETS: Readonly<Record<string, readonly number[]>> = { C: [-1, 3, 2, 0, 1, 0], G: [3, 2, 0, 0, 0, 3] };
const fretsOf = (chord: string) => FRETS[chord];

/** `text`'s alphaTex in `time`, on the guitar. */
const texOf = (text: string, time?: string) => songTex(barsOf(songOf(text), metreOf(time)), metreOf(time), 100, "guitar", fretsOf);

/** The note-ons of `tex`'s MIDI, in order: key, tick and velocity. */
const notesOf = (tex: string) =>
  midiOf(tex)
    .file.tracks.flatMap((track) => track.events)
    .filter((event): event is midi.NoteOnEvent => event instanceof midi.NoteOnEvent && event.noteVelocity > 0)
    .sort((a, b) => a.tick - b.tick || a.noteKey - b.noteKey)
    .map(({ noteKey, tick, noteVelocity }) => ({ key: noteKey, tick, velocity: noteVelocity }));

describe("a sheet's alphaTex", () => {
  it("heads the bars with the tempo, the metre, the sound and a guitar's tuning", () => {
    expect(texOf("[C]one", "3/4")).toBe("\\tempo 100\n\\ts (3 4)\n\\instrument 25\n\\tuning (E4 B3 G3 D3 A2 E2)\n.\n(3.5 2.4 0.3 1.2 0.1).4 {bd} (3.5 2.4 0.3 1.2 0.1).4 {bd} (3.5 2.4 0.3 1.2 0.1).4 {bd}");
  });

  it("strums down low to high and up high to low, the accented strum louder", () => {
    const notes = notesOf(texOf("{x_strum: >D U}\n[C]one", "2/4"));
    const down = notes.filter(({ tick }) => tick < 960);
    const up = notes.filter(({ tick }) => tick >= 960);
    expect(down.map(({ key }) => key)).toEqual([48, 52, 55, 60, 64]);
    expect([...up].sort((a, b) => a.tick - b.tick).map(({ key }) => key)).toEqual([64, 60, 55, 52, 48]);
    expect(Math.min(...down.map(({ velocity }) => velocity))).toBeGreaterThan(Math.max(...up.map(({ velocity }) => velocity)));
  });

  it("rests a beat with no strum, and a bar of a chord it has no voicing of", () => {
    expect(texOf("{x_strum: D - D U}\n[N.C.]one", undefined)).toContain("\n.\nr.4 r.4 r.4 r.4");
    const notes = notesOf(texOf("{x_strum: D - D U}\n[C]one [X]two [G]three"));
    expect(notes.some(({ tick }) => tick >= 3840 && tick < 7680)).toBe(false);
    expect(notes.filter(({ tick }) => tick >= 7680)).not.toEqual([]);
  });

  it("names the bar and the beat at a tick, for the cursor", () => {
    const { beatAt } = midiOf(texOf("{x_strum: D - D U}\n[C]one [G]two"));
    expect([beatAt(0), beatAt(960), beatAt(3840 + 2900)]).toEqual([
      { bar: 0, beat: 0 },
      { bar: 0, beat: 1 },
      { bar: 1, beat: 3 },
    ]);
  });

  it("plays at {tempo}, or 100 beats a minute without one", () => {
    expect([tempoOf("72"), tempoOf(undefined), tempoOf("3/4"), tempoOf("fast")]).toEqual([72, DEFAULT_TEMPO, DEFAULT_TEMPO, DEFAULT_TEMPO]);
    expect(songTex([], COMMON_TIME, 72, "piano", fretsOf)).toContain("\\tempo 72\n");
  });
});
