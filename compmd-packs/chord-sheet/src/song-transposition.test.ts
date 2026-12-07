// A song's chords moved: by `transpose`, the key with them; or alone, as a capo's shapes need.
import { describe, expect, it } from "vitest";
import { songOf } from "./song-reader.ts";
import { transposed, withChordsMoved } from "./song-transposition.ts";

describe("transposed", () => {
  it("moves the chords and the key, in the new key's spelling", () => {
    const song = transposed(songOf("{key: G}\n[G]La [C]la"), 3);
    expect(song.key).toBe("Bb");
    expect(song.parts[0]?.lines[0]).toEqual({ type: "lyrics", runs: [{ chord: "Bb", text: "La " }, { chord: "Eb", text: "la" }] });
  });

  it("keeps a song at 0, and spells as written without a key", () => {
    const song = songOf("[Eb]La [F#]la");
    expect(transposed(song, 0)).toBe(song);
    expect(transposed(song, 1).parts[0]?.lines[0]).toEqual({ type: "lyrics", runs: [{ chord: "E", text: "La " }, { chord: "G", text: "la" }] });
  });
});

describe("withChordsMoved", () => {
  it("moves the chords alone, keeping the key and every other line", () => {
    const song = withChordsMoved(songOf("{key: A}\n{c: Slowly}\n[A]La"), -2, false);
    expect(song.key).toBe("A");
    expect(song.parts[0]?.lines).toEqual([
      { type: "comment", text: "Slowly" },
      { type: "lyrics", runs: [{ chord: "G", text: "La" }] },
    ]);
  });
});
