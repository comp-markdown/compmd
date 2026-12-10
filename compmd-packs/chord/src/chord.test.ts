// The component with svguitar itself: what it draws from a name and from a fingering, in which colour, and how it
// fails on what it can't draw.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component, { inkOf, type Params } from "./chord.ts";

const PARAMS: Params = { instrument: "guitar", transpose: 0, voicing: 1, play: true, sound: "piano", duration: "quarter" };

/** The component drawing `params` in `scheme`. */
const drawing = (params: Partial<Params>, scheme: "light" | "dark" = "light") => mountForTest(component, { params: { ...PARAMS, ...params }, fallback: "The chord", scheme });

describe("chord", () => {
  it("draws a named chord, titled, labelled with the fallback text", async () => {
    const shown = drawing({ name: "Am7" });
    await shown.settled();
    const diagram = shown.target.querySelector("[role=img]");
    expect(diagram?.getAttribute("aria-label")).toBe("The chord");
    expect(diagram?.querySelector("svg")?.textContent).toContain("Am7");
    expect(shown.failures).toEqual([]);
    shown.destroy();
  });

  it("draws a fingering, on a ukulele too", async () => {
    const shown = drawing({ name: "C", frets: "0003", instrument: "ukulele" });
    await shown.settled();
    expect(shown.target.querySelector("svg")).not.toBeNull();
    expect(shown.failures).toEqual([]);
    shown.destroy();
  });

  it("draws in the page's colour, and again in the other scheme's when it changes", async () => {
    const shown = drawing({ name: "G" }, "dark");
    await shown.settled();
    const svg = () => shown.target.querySelector("svg")?.outerHTML ?? "";
    expect(svg()).toContain(inkOf("dark"));
    shown.setScheme("light");
    await shown.settled();
    expect(svg()).toContain(inkOf("light"));
    expect(svg()).not.toContain(inkOf("dark"));
    shown.destroy();
  });

  it("puts a play button under a chord with a string to play, and none under one without", async () => {
    const shown = drawing({ name: "C" });
    await shown.settled();
    expect(shown.target.querySelector("button.chord-play")?.textContent).toBe("▶ Play");
    shown.destroy();
    const silent = drawing({ frets: "xxxxxx" });
    await silent.settled();
    expect(silent.target.querySelector("svg")).not.toBeNull();
    expect(silent.target.querySelector("button")).toBeNull();
    silent.destroy();
  });

  it("draws the diagram without a play button when play is false", async () => {
    const shown = drawing({ name: "C", play: false });
    await shown.settled();
    expect(shown.target.querySelector("svg")).not.toBeNull();
    expect(shown.target.querySelector("button")).toBeNull();
    shown.destroy();
  });

  it("fails on what it can't draw, showing the fallback", async () => {
    for (const [params, failure] of [
      [{}, "chord draws a chord from its name or its frets: give one of them"],
      [{ name: "Am", voicing: 9 }, "chords-db has 4 guitar voicings of Am: voicing is 1 to 4"],
      [{ frets: "x32010", transpose: 2 }, "transpose moves a chord named by name; a fingering is drawn as written"],
    ] as const) {
      const shown = drawing(params);
      await shown.settled();
      expect(shown.failures).toEqual([failure]);
      expect(shown.target.textContent).toBe("The chord");
      shown.destroy();
    }
  });
});
