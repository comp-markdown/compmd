// The keyboard made from the notes the pack ships: every key has a recording at most a semitone away, and resampling
// shifts a recording's pitch as a sampler does. Decoding needs Web Audio, which the browser tests have.
import { describe, expect, it } from "vitest";
import { KEYS, resample, sourcesOf } from "./notes.ts";
import { PIANO } from "./piano.ts";

describe("KEYS", () => {
  it("names a piano's 88 keys as abcjs's sound fonts do, A0 to C8, with flats", () => {
    expect(KEYS).toHaveLength(88);
    expect(KEYS.slice(0, 4)).toEqual(["A0", "Bb0", "B0", "C1"]);
    expect(KEYS[39]).toBe("C4");
    expect(KEYS.at(-1)).toBe("C8");
  });
});

describe("sourcesOf", () => {
  it("plays every key from the notes the pack ships, none more than a semitone away", () => {
    const sources = sourcesOf(new Set(Object.keys(PIANO)));
    expect([...sources.keys()]).toEqual(KEYS);
    for (const { semitones } of sources.values()) expect(Math.abs(semitones)).toBeLessThanOrEqual(1);
  });

  it("plays a shipped key as it is, and its neighbours shifted from it", () => {
    const sources = sourcesOf(new Set(["C4"]));
    expect(sources.get("C4")).toEqual({ from: "C4", semitones: 0 });
    expect(sources.get("Db4")).toEqual({ from: "C4", semitones: 1 });
    expect(sources.get("B3")).toEqual({ from: "C4", semitones: -1 });
    expect(sources.get("D4")).toEqual({ from: "C4", semitones: 2 });
    expect(sources.has("E4")).toBe(false);
  });

  it("ships one key in three, A0 to C8: about 0.9 MB of the sound font", () => {
    expect(Object.keys(PIANO)).toEqual(KEYS.filter((_, key) => key % 3 === 0));
    expect(Object.values(PIANO).join("").length).toBeLessThan(1_000_000);
  });
});

describe("resample", () => {
  /** A sine wave of `cycles` cycles over `length` samples. */
  const sine = (length: number, cycles: number) => Float32Array.from({ length }, (_, index) => Math.sin((2 * Math.PI * cycles * index) / length));

  /** How many times `samples` crosses zero going up: its cycles. */
  const cyclesOf = (samples: Float32Array) => samples.reduce((count, value, index) => count + (index > 0 && (samples[index - 1] ?? 0) < 0 && value >= 0 ? 1 : 0), 0);

  it("an octave up halves the length and keeps every cycle, so the pitch doubles", () => {
    const octave = resample(sine(4800, 100), 12);
    expect(octave).toHaveLength(2400);
    expect(cyclesOf(octave)).toBe(cyclesOf(sine(4800, 100)));
  });

  it("a semitone down lengthens it by the twelfth root of two", () => {
    expect(resample(sine(4800, 100), -1).length).toBe(Math.floor(4800 * 2 ** (1 / 12)));
  });

  it("interpolates between samples", () => {
    expect([...resample(Float32Array.from([0, 1, 0, -1, 0, 1]), -12)].slice(0, 4)).toEqual([0, 0.5, 1, 0.5]);
  });
});
