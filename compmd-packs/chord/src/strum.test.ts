// The alphaTex a chord plays, and the keys its strings sound, checked against what alphaTab makes of it.
import { midi } from "@comp-markdown/guitar-player";
import { describe, expect, it } from "vitest";
import { fingeringOf } from "./fingering.ts";
import { midiOf } from "./player.ts";
import { type Duration, pitchesOf, strumOf } from "./strum.ts";

const C = fingeringOf("x32010", "guitar");

/** The note-ons of `file`, in the order they start. */
const noteOns = (file: midi.MidiFile) =>
  file.tracks
    .flatMap((track) => track.events)
    .filter((event): event is midi.NoteOnEvent => event instanceof midi.NoteOnEvent && event.noteVelocity > 0)
    .sort((a, b) => a.tick - b.tick);

/** The keys of `file`'s notes, in the order they start. */
const keysOf = (file: midi.MidiFile) => noteOns(file).map((event) => event.noteKey);

/** The tick `file` ends on: its last event's. */
const endOf = (file: midi.MidiFile) => Math.max(...file.tracks.flatMap((track) => track.events).map((event) => event.tick));

describe("a chord's strum", () => {
  it("is one beat of the strings played, strummed down, in a bar its length, at 80 beats a minute", () => {
    expect(strumOf(C, "guitar", "guitar", "quarter")).toBe("\\tempo 80\n\\ts (1 4)\n\\instrument 25\n\\tuning (E4 B3 G3 D3 A2 E2)\n.\n(3.5 2.4 0.3 1.2 0.1).4 {bd}");
    expect(strumOf(C, "guitar", "piano", "quarter")).toContain("\\instrument 0\n");
  });

  it("lasts the note value it is given, from a double whole note to a sixteenth, its bar ending with it", () => {
    const lengths: [Duration, string, number][] = [
      ["double", "\\ts (8 4)", 7680],
      ["whole", "\\ts (4 4)", 3840],
      ["half", "\\ts (2 4)", 1920],
      ["quarter", "\\ts (1 4)", 960],
      ["eighth", "\\ts (1 8)", 480],
      ["sixteenth", "\\ts (1 16)", 240],
    ];
    for (const [duration, bar, ticks] of lengths) {
      const tex = strumOf(C, "guitar", "guitar", duration);
      expect(tex).toContain(bar);
      expect(endOf(midiOf(tex))).toBe(ticks);
    }
  });

  it("plays each string's key, low to high, the keys its strings are known by", () => {
    expect(pitchesOf(C, "guitar")).toEqual([undefined, 48, 52, 55, 60, 64]);
    expect(keysOf(midiOf(strumOf(C, "guitar", "guitar", "quarter")))).toEqual([48, 52, 55, 60, 64]);
  });

  it("counts frets from the nut for a chord up the neck", () => {
    const high = fingeringOf("x 10 12 12 11 10", "guitar");
    expect(strumOf(high, "guitar", "guitar", "quarter")).toContain("(10.5 12.4 12.3 11.2 10.1).4");
    expect(pitchesOf(high, "guitar")).toEqual([undefined, 55, 62, 67, 70, 74]);
  });

  it("tunes a ukulele G C E A, its G high", () => {
    const F = fingeringOf("2010", "ukulele");
    expect(strumOf(F, "ukulele", "piano", "whole")).toContain("\\tuning (A4 E4 C4 G4)\n.\n(2.4 0.3 1.2 0.1).1 {bd}");
    expect(keysOf(midiOf(strumOf(F, "ukulele", "piano", "whole")))).toEqual(pitchesOf(F, "ukulele"));
  });
});
