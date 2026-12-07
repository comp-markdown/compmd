// The component and the sheet it draws: the heading, chords over their words, the chorus set off, transposing, and
// how it fails on a song with a mistake.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component, { type Params, transposed } from "./chord-sheet.ts";
import { songOf } from "./song-reader.ts";

const SONG = `{title: Amazing Grace}
{subtitle: John Newton, 1779}
{key: G}
{capo: 2}
{tempo: 3/4}

A[G]mazing [G7]grace, how sweet the sound
That saved a wretch like me;

{soc: Refrain}
[C]La la
{eoc}
{comment: Slower}
{chorus}

{sot}
e|--0--|
{eot}`;

/** The component drawing `params`. */
const drawing = (params: Partial<Params>) => mountForTest(component, { params: { code: SONG, transpose: 0, ...params }, fallback: "Amazing Grace" });

/** The chords the sheet shows, in order. */
const chordsIn = (target: Element) => [...target.querySelectorAll(".chord-sheet-run .chord-sheet-chord")].map((chord) => chord.textContent).filter((chord) => chord !== " ");

describe("chord-sheet", () => {
  it("draws the heading, each chord over its words, the parts and their notes, labelled with the fallback text", async () => {
    const shown = drawing({});
    await shown.settled();
    const sheet = shown.target.querySelector(".chord-sheet");
    expect(sheet?.getAttribute("aria-label")).toBe("Amazing Grace");
    expect(sheet?.querySelector(".chord-sheet-title")?.textContent).toBe("Amazing Grace");
    expect(sheet?.querySelector(".chord-sheet-subtitle")?.textContent).toBe("John Newton, 1779");
    expect(sheet?.querySelector(".chord-sheet-facts")?.textContent).toBe("Key: G · Capo: 2 · Tempo: 3/4");
    const [first, second] = [...(sheet?.querySelectorAll(".chord-sheet-line") ?? [])];
    expect([...(first?.querySelectorAll(".chord-sheet-run") ?? [])].map((run) => [run.firstChild?.textContent, run.lastChild?.textContent])).toEqual([
      [" ", "A"],
      ["G", "mazing "],
      ["G7", "grace, how sweet the sound"],
    ]);
    // A line without chords is its words alone.
    expect(second?.querySelector(".chord-sheet-run")).toBeNull();
    expect(second?.textContent).toBe("That saved a wretch like me;");
    const chorus = sheet?.querySelector(".chord-sheet-chorus");
    expect(chorus?.getAttribute("aria-label")).toBe("Refrain");
    expect(chorus?.querySelector(".chord-sheet-label")?.textContent).toBe("Refrain");
    expect(sheet?.querySelector(".chord-sheet-comment")?.textContent).toBe("Slower");
    expect(sheet?.querySelector(".chord-sheet-again")?.textContent).toBe("Refrain");
    expect(sheet?.querySelector(".chord-sheet-verbatim")?.textContent).toBe("e|--0--|");
    expect(shown.failures).toEqual([]);
    shown.destroy();
  });

  it("transposes every chord and the key, in the new key's spelling", async () => {
    const shown = drawing({ transpose: 3 });
    await shown.settled();
    expect(chordsIn(shown.target)).toEqual(["Bb", "Bb7", "Eb"]);
    expect(shown.target.querySelector(".chord-sheet-facts")?.textContent).toContain("Key: Bb");
    shown.destroy();
  });

  it("fails on a song with a mistake, showing the fallback", async () => {
    const shown = drawing({ code: "{title: A}\n[G Amazing" });
    await shown.settled();
    expect(shown.failures).toEqual(["line 2: a chord's [ isn't closed by ]"]);
    expect(shown.target.textContent).toBe("Amazing Grace");
    shown.destroy();
  });
});

describe("transposed", () => {
  it("keeps a song at 0, and spells as written without a key", () => {
    const song = songOf("[Eb]La [F#]la");
    expect(transposed(song, 0)).toBe(song);
    expect(transposed(song, 1).parts[0]?.lines[0]).toEqual({ type: "lyrics", runs: [{ chord: "E", text: "La " }, { chord: "G", text: "la" }] });
  });
});
