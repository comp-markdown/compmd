// The component with abcjs itself: what it draws, in which colour, its play button, and how it fails on a block with
// no tune. Playing needs Web Audio, which the browser tests have.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component, { inkOf } from "./music-abc.ts";

const TUNE = "X:1\nT:Scale\nM:4/4\nL:1/4\nK:C\nCDEF|GABc|]";

/** The component drawing `code` in `scheme`, with a play button unless `play` is false. */
const drawing = (code: string, scheme: "light" | "dark" = "light", play = true) => mountForTest(component, { params: { code, play }, fallback: "A scale of C", scheme });

describe("music-abc", () => {
  it("draws the tune as sheet music, labelled with the fallback text, with its title", async () => {
    const shown = drawing(TUNE);
    await shown.settled();
    const score = shown.target.querySelector("[role=img]");
    expect(score?.getAttribute("aria-label")).toBe("A scale of C");
    expect(score?.querySelector("svg")?.textContent).toContain("Scale");
    expect(shown.failures).toEqual([]);
    shown.destroy();
  });

  it("draws in the page's colour, and again in the other scheme's when it changes", async () => {
    const shown = drawing(TUNE, "dark");
    await shown.settled();
    const svg = () => shown.target.querySelector("svg")?.outerHTML ?? "";
    expect(svg()).toContain(inkOf("dark"));
    shown.setScheme("light");
    await shown.settled();
    expect(svg()).toContain(inkOf("light"));
    expect(svg()).not.toContain(inkOf("dark"));
    shown.destroy();
  });

  it("has a play button, which paper doesn't print", async () => {
    const shown = drawing(TUNE);
    await shown.settled();
    const button = shown.target.querySelector("button");
    expect(button?.textContent).toBe("▶ Play");
    expect(button?.className).toBe("music-abc-play");
    expect(button?.getAttribute("aria-pressed")).toBe("false");
    shown.destroy();
  });

  it("draws the score without a play button when play is false", async () => {
    const shown = drawing(TUNE, "light", false);
    await shown.settled();
    expect(shown.target.querySelector("svg")).not.toBeNull();
    expect(shown.target.querySelector("button")).toBeNull();
    shown.destroy();
  });

  it("fails on a block with no tune, shows the ABC, and draws once there is one", async () => {
    const shown = drawing("This is a note about a tune, not the tune.");
    await shown.settled();
    expect(shown.failures).toEqual(["abcjs couldn't read this tune: Music Line:1:2: Unknown character ignored: This is a note about a tune, not the tune."]);
    expect(shown.target.textContent).toBe("A scale of C");
    shown.update({ code: TUNE });
    await shown.settled();
    expect(shown.target.querySelector("svg")).not.toBeNull();
    shown.destroy();
  });
});
