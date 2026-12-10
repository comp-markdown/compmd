// The component and the sheet it draws: the heading, chords over their words, the chorus set off, transposing, and
// how it fails on a song with a mistake.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it, vi } from "vitest";
import component, { accentOf, colourOf, fretsOf, type Params } from "./chord-sheet.ts";
import { midiOf } from "./player.ts";

// The synth runs in a page (test/page.test.ts); here the button is only drawn, and the alphaTex it would play read.
vi.mock("./player.ts", () => ({ play: vi.fn(() => ({ stop: vi.fn(), ended: new Promise(() => undefined) })), midiOf: vi.fn() }));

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
const drawing = (params: Partial<Params>) => mountForTest(component, { params: { code: SONG, transpose: 0, play: true, sound: "piano", ...params }, fallback: "Amazing Grace" });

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

  it("plays the chords the menu shows, as they are named, so a capo the reader chooses is heard", async () => {
    /** The alphaTex the button of `code`'s sheet plays, with the capo on fret `capo` chosen in its menu. */
    const played = async (code: string, capo?: number) => {
      const shown = drawing({ code, sound: "guitar" });
      await shown.settled();
      const select = shown.target.querySelector<HTMLSelectElement>(".chord-sheet-menu select");
      if (select === null) throw new Error("no menu");
      if (capo !== undefined) {
        select.value = String(capo);
        select.dispatchEvent(new Event("change"));
      }
      vi.mocked(midiOf).mockClear();
      shown.target.querySelector<HTMLButtonElement>(".chord-sheet-play")?.click();
      shown.destroy();
      return vi.mocked(midiOf).mock.calls[0]?.[0];
    };
    const bFlat = "{key: Bb}\n[Bb]La [Eb]la [F]la";
    const withCapoOne = await played(bFlat, 1);
    expect(withCapoOne).toBe(await played("{key: A}\n[A]La [D]la [E]la"));
    expect(withCapoOne).not.toBe(await played(bFlat));
    // A song's own capo is a choice like any other: its chords play as written.
    expect(await played("{key: A}\n{capo: 2}\n[A]La [D]la [E]la")).toBe(withCapoOne);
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

  it("puts a play button beside the menu, one still after a capo is chosen, and none on a song without chords", async () => {
    const shown = drawing({ code: "{key: Bb}\n[Bb]La [Eb]la" });
    await shown.settled();
    const button = shown.target.querySelector(".chord-sheet-controls .chord-sheet-play");
    expect(button?.textContent).toBe("▶ Play");
    const select = shown.target.querySelector<HTMLSelectElement>(".chord-sheet-menu select");
    if (select === null) throw new Error("no menu");
    select.value = "1";
    select.dispatchEvent(new Event("change"));
    // A new button, for the chords now shown.
    expect(shown.target.querySelectorAll(".chord-sheet-controls .chord-sheet-play")).toHaveLength(1);
    expect(shown.target.querySelector(".chord-sheet-play")?.textContent).toBe("▶ Play");
    shown.destroy();
    const words = drawing({ code: "No chords here" });
    await words.settled();
    expect(words.target.querySelector(".chord-sheet-play")).toBeNull();
    words.destroy();
  });

  it("keeps the menu and leaves the play button out when play is false", async () => {
    const shown = drawing({ code: "[G]La [C]la", play: false });
    await shown.settled();
    expect(shown.target.querySelector(".chord-sheet-menu")).not.toBeNull();
    expect(shown.target.querySelector(".chord-sheet-play")).toBeNull();
    shown.destroy();
  });

  it("marks the line and the chord playing in the document's colours, or in a blue", async () => {
    vi.stubGlobal("CSS", { supports: (_: string, value: string) => value !== "not a colour" });
    const shown = drawing({ code: "[G]La", cursor: "#d1242f", highlight: "not a colour" });
    await shown.settled();
    const sheet = shown.target.querySelector<HTMLElement>(".chord-sheet");
    expect(sheet?.style.getPropertyValue("--chord-sheet-cursor")).toBe("#d1242f");
    expect(sheet?.style.getPropertyValue("--chord-sheet-highlight")).toBe(accentOf("light"));
    expect(colourOf(undefined, "dark")).toBe("#4493f8");
    shown.destroy();
    vi.unstubAllGlobals();
  });

  it("fails on a song with a mistake, showing the fallback", async () => {
    const shown = drawing({ code: "{title: A}\n[G Amazing" });
    await shown.settled();
    expect(shown.failures).toEqual(["line 2: a chord's [ isn't closed by ]"]);
    expect(shown.target.textContent).toBe("Amazing Grace");
    shown.destroy();
  });
});

describe("fretsOf", () => {
  it("gives the frets from the nut of chords-db's first guitar voicing, the shape chord draws", () => {
    expect(fretsOf("Am7")).toEqual([-1, 0, 2, 0, 1, 0]);
    expect(fretsOf("Amin7")).toEqual(fretsOf("Am7"));
    // A voicing up the neck is counted from its base fret: Bb's barre on the first fret.
    expect(fretsOf("Bb")?.every((fret) => fret === -1 || fret >= 1)).toBe(true);
  });

  it("gives nothing for a chord it can't find, whose bar rests", () => {
    expect(fretsOf("N.C.")).toBeUndefined();
  });});
