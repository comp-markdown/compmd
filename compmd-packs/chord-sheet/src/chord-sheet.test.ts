// The component and the sheet it draws: the heading, chords over their words, the chorus set off, transposing, and
// how it fails on a song with a mistake.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component, { type Params } from "./chord-sheet.ts";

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

  it("offers the song as written, the easy capo, no capo and capos 1 to 7, and redraws the chords for the choice", async () => {
    const shown = drawing({ code: "{key: Bb}\n{x_strum: D DU}\n[Bb]La [Eb]la [F]la" });
    await shown.settled();
    const select = shown.target.querySelector<HTMLSelectElement>(".chord-sheet-menu select");
    expect([...(select?.options ?? [])].map((option) => option.textContent)).toEqual(["Original", "Easy (capo 1)", "No capo", ...[1, 2, 3, 4, 5, 6, 7].map((capo) => `Capo ${String(capo)}`)]);
    if (select === null) throw new Error("no menu");
    select.value = "1";
    select.dispatchEvent(new Event("change"));
    expect(chordsIn(shown.target)).toEqual(["A", "D", "E"]);
    expect(shown.target.querySelector(".chord-sheet-facts")?.textContent).toBe("Key: A · Capo: 1");
    // The menu stays, with the reader's choice, and so does the rest of the sheet.
    expect(shown.target.querySelector(".chord-sheet-menu select")).toBe(select);
    expect(shown.target.querySelector(".chord-sheet-strum")?.getAttribute("aria-label")).toBe("Strum: down, down, up");
    shown.destroy();
  });

  it("names the song's own capo in its first choice, and offers no menu for a song without chords", async () => {
    const shown = drawing({});
    await shown.settled();
    expect(shown.target.querySelector(".chord-sheet-menu option")?.textContent).toBe("Original (capo 2)");
    shown.destroy();
    const words = drawing({ code: "{title: A poem}\nNo chords here" });
    await words.settled();
    expect(words.target.querySelector(".chord-sheet-menu")).toBeNull();
    words.destroy();
  });

  it("draws a strumming pattern as arrows and dots, an accent marked", async () => {
    const shown = drawing({ code: "{x_strum: >D - U}\n[G]La" });
    await shown.settled();
    const strokes = [...shown.target.querySelectorAll(".chord-sheet-stroke")];
    expect(strokes.map((stroke) => stroke.textContent)).toEqual(["↓", "·", "↑"]);
    expect(strokes.map((stroke) => stroke.classList.contains("chord-sheet-accent"))).toEqual([true, false, false]);
    expect(shown.target.querySelector(".chord-sheet-strum")?.getAttribute("aria-label")).toBe("Strum: accented down, rest, up");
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
