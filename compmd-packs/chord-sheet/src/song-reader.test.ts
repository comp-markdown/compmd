// The ChordPro reader over the songs' own ChordPro: chords in a line, the heading, parts, comments, tabs, and the
// lines it refuses.
import { describe, expect, it } from "vitest";
import { songOf } from "./song-reader.ts";

const SUSANNA = `{title: Oh! Susanna}
{artist: Stephen Foster}
{key: C}
{capo: 2}
{tempo: 120}
# The second verse is left out.

{start_of_verse: Verse 1}
I [C]come from Alabama with my [G7]banjo on my knee,
I'm [C]going to Louisi[G7]ana, my true love for to [C]see.
{end_of_verse}

{soc}
[F]Oh! Su[C]sanna
{eoc}

{c: Twice}
{chorus}`;

describe("songOf", () => {
  it("reads the heading's facts, by their long and short names", () => {
    const song = songOf(SUSANNA);
    expect(song).toMatchObject({ title: "Oh! Susanna", artist: "Stephen Foster", key: "C", capo: "2", tempo: "120" });
    expect(songOf("{t: A}\n{st: B}").subtitle).toBe("B");
    expect(songOf("{time: 3/4}").time).toBe("3/4");
  });

  it("reads a line's runs: the words before its first chord, then each chord with the words after it", () => {
    const [verse] = songOf(SUSANNA).parts;
    expect(verse?.kind).toBe("verse");
    expect(verse?.label).toBe("Verse 1");
    expect(verse?.lines[0]).toEqual({
      type: "lyrics",
      runs: [{ text: "I " }, { chord: "C", text: "come from Alabama with my " }, { chord: "G7", text: "banjo on my knee," }],
    });
    expect(verse?.lines[1]).toMatchObject({ runs: [{ text: "I'm " }, { chord: "C" }, { chord: "G7", text: "ana, my true love for to " }, { chord: "C", text: "see." }] });
  });

  it("reads a chord at the line's end, two chords together, and a chord marked as an annotation", () => {
    expect(songOf("[Am][G]Go [*riff]").parts[0]?.lines[0]).toEqual({ type: "lyrics", runs: [{ chord: "Am", text: "" }, { chord: "G", text: "Go " }, { chord: "riff", text: "" }] });
  });

  it("reads a bar line, |, as the start of a run: the chord's after it, with only spaces between, or the words'", () => {
    expect(songOf("| [C]Twinkle, twinkle, |[F]little [C]star, | how I").parts[0]?.lines[0]).toEqual({
      type: "lyrics",
      runs: [
        { chord: "C", text: "Twinkle, twinkle, ", bar: true },
        { chord: "F", text: "little ", bar: true },
        { chord: "C", text: "star, " },
        { text: " how I", bar: true },
      ],
    });
    expect(songOf("A- | [G]mazing").parts[0]?.lines[0]).toEqual({ type: "lyrics", runs: [{ text: "A- " }, { chord: "G", text: "mazing", bar: true }] });
  });

  it("reads the parts in order, the chorus sung again by its label, and comments", () => {
    const { parts } = songOf(SUSANNA);
    expect(parts.map((part) => part.kind)).toEqual(["verse", "chorus", "none"]);
    expect(parts[2]?.lines).toEqual([
      { type: "comment", text: "Twice" },
      { type: "chorus-again", label: "Chorus" },
    ]);
    expect(songOf("{soc: Refrain}\n[C]La\n{eoc}\n{chorus}").parts[1]?.lines).toEqual([{ type: "chorus-again", label: "Refrain" }]);
  });

  it("keeps one gap for blank lines within a part and none at its ends, and skips comment lines", () => {
    const { parts } = songOf("\n\nOne\n\n\nTwo\n# a note\n\n");
    expect(parts).toEqual([{ kind: "none", lines: [{ type: "lyrics", runs: [{ text: "One" }] }, { type: "gap" }, { type: "lyrics", runs: [{ text: "Two" }] }] }]);
  });

  it("keeps a tab's and a grid's lines as written, a # in them too", () => {
    const tab = songOf("{sot}\ne|--0--3--|\n#  x\n{eot}").parts[0];
    expect(tab).toEqual({ kind: "tab", lines: [{ type: "verbatim", text: "e|--0--3--|" }, { type: "verbatim", text: "#  x" }] });
    expect(songOf("{start_of_grid}\n| G . | C . |\n{end_of_grid}").parts[0]?.kind).toBe("grid");
  });

  it("reads a strumming pattern where it is written, spaced or not, with its accents and rests", () => {
    const [heading, verse] = songOf("{t: A}\n{x_strum: D - >D U}\n{sov}\n{x_strum: dudu.}\n[G]La\n{eov}").parts;
    const down = { direction: "down", accent: false };
    expect(heading?.lines).toEqual([{ type: "strum", strokes: [down, { direction: "rest", accent: false }, { direction: "down", accent: true }, { direction: "up", accent: false }] }]);
    expect(verse?.lines[0]).toEqual({ type: "strum", strokes: [down, { direction: "up", accent: false }, down, { direction: "up", accent: false }, { direction: "rest", accent: false }] });
  });

  it("refuses a strum with a sign that isn't a stroke, naming the line", () => {
    expect(() => songOf("{x_strum: D X U}")).toThrow("line 1: a strum's X isn't D, U, - or >");
  });

  it("skips a directive it doesn't know, and reads Windows line ends", () => {
    expect(songOf("{new_song}\r\n{x_custom: 1}\r\n[G]La").parts).toEqual([{ kind: "none", lines: [{ type: "lyrics", runs: [{ chord: "G", text: "La" }] }] }]);
  });

  it("refuses an unclosed chord or directive, and a part ended that isn't open, naming the line", () => {
    expect(() => songOf("{title: A}\n[G Amazing")).toThrow("line 2: a chord's [ isn't closed by ]");
    expect(() => songOf("{title: A")).toThrow("line 1: a directive's { isn't closed by }");
    expect(() => songOf("{sov}\nLa\n{eoc}")).toThrow("line 3: {eoc} ends a chorus that isn't open");
  });
});
