// The alphaTex a chord plays, and the keys its strings sound, checked against what alphaTab makes of it.
import { midi } from "@comp-markdown/guitar-player";
import { describe, expect, it } from "vitest";
import { fingeringOf } from "./fingering.ts";
import { midiOf } from "./player.ts";
import { pitchesOf, strumOf } from "./strum.ts";

const C = fingeringOf("x32010", "guitar");

/** The keys of `file`'s notes, in the order they start. */
const keysOf = (file: midi.MidiFile) =>
  file.tracks
    .flatMap((track) => track.events)
    .filter((event): event is midi.NoteOnEvent => event instanceof midi.NoteOnEvent && event.noteVelocity > 0)
    .sort((a, b) => a.tick - b.tick)
    .map((event) => event.noteKey);

describe("a chord's strum", () => {
  it("is one whole-note beat of the strings played, strummed down, at 100 beats a minute", () => {
    expect(strumOf(C, "guitar", "guitar")).toBe("\\tempo 100\n\\instrument 25\n\\tuning (E4 B3 G3 D3 A2 E2)\n.\n(3.5 2.4 0.3 1.2 0.1).1 {bd}");
    expect(strumOf(C, "guitar", "piano")).toContain("\\instrument 0\n");
  });

  it("plays each string's key, low to high, the keys its strings are known by", () => {
    expect(pitchesOf(C, "guitar")).toEqual([undefined, 48, 52, 55, 60, 64]);
    expect(keysOf(midiOf(strumOf(C, "guitar", "guitar")))).toEqual([48, 52, 55, 60, 64]);
  });

  it("counts frets from the nut for a chord up the neck", () => {
    const high = fingeringOf("x 10 12 12 11 10", "guitar");
    expect(strumOf(high, "guitar", "guitar")).toContain("(10.5 12.4 12.3 11.2 10.1).1");
    expect(pitchesOf(high, "guitar")).toEqual([undefined, 55, 62, 67, 70, 74]);
  });

  it("tunes a ukulele G C E A, its G high", () => {
    const F = fingeringOf("2010", "ukulele");
    expect(strumOf(F, "ukulele", "piano")).toContain("\\tuning (A4 E4 C4 G4)\n.\n(2.4 0.3 1.2 0.1).1 {bd}");
    expect(keysOf(midiOf(strumOf(F, "ukulele", "piano")))).toEqual(pitchesOf(F, "ukulele"));
  });
});
