// The play button with the synth stood in for: Play strums the chord's alphaTex, each key the synth reports lights the
// strings that sound it, and the end, Stop or the diagram going clears them. The page test plays it in Chrome and WebKit.
import { describe, expect, it, vi } from "vitest";

/** The performance the stand-in synth is playing: the test reports keys and ends it. */
interface StandIn {
  tex: string;
  sounding: (key: number) => void;
  end: () => void;
  stop: ReturnType<typeof vi.fn>;
}

const synth: StandIn = { tex: "", sounding: () => undefined, end: () => undefined, stop: vi.fn() };

vi.mock("./player.ts", () => ({
  play: (tex: string, sounding: (key: number) => void) => {
    synth.tex = tex;
    synth.sounding = sounding;
    let end: () => void = () => undefined;
    const ended = new Promise<void>((resolve) => (end = resolve));
    synth.end = end;
    synth.stop.mockImplementation(() => {
      end();
    });
    return { stop: synth.stop, ended };
  },
}));

const { playButton } = await import("./play-button.ts");

/** A stand-in for a diagram's marks: which strings are lit. */
function marks() {
  const lit = new Set<number>();
  return {
    lit,
    light: (index: number) => {
      lit.add(index);
    },
    clear: () => {
      lit.clear();
    },
    svg: document.createElement("div"), voicing: { frets: [], baseFret: 1, barres: [] } };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("the play button", () => {
  it("strums the chord, lights each string as its key sounds, and clears at the end", async () => {
    const shown = marks();
    const button = playButton("the tex", shown as never, [undefined, 48, 52, 55, 60, 64], new AbortController().signal);
    expect([button.textContent, button.getAttribute("aria-pressed")]).toEqual(["▶ Play", "false"]);
    button.click();
    expect([synth.tex, button.textContent, button.getAttribute("aria-pressed")]).toEqual(["the tex", "■ Stop", "true"]);
    synth.sounding(48);
    synth.sounding(55);
    expect([...shown.lit]).toEqual([1, 3]);
    synth.end();
    await settle();
    expect([shown.lit.size, button.textContent]).toEqual([0, "▶ Play"]);
  });

  it("lights every string that sounds the same key", () => {
    const shown = marks();
    playButton("", shown as never, [69, 60, 65, 69], new AbortController().signal).click();
    synth.sounding(69);
    expect([...shown.lit]).toEqual([0, 3]);
  });

  it("stops on Stop, and when the diagram is drawn again or goes", async () => {
    const shown = marks();
    const drawn = new AbortController();
    const button = playButton("", shown as never, [48], drawn.signal);
    button.click();
    button.click();
    await settle();
    expect(synth.stop).toHaveBeenCalledTimes(1);
    expect(button.textContent).toBe("▶ Play");
    button.click();
    drawn.abort();
    await settle();
    expect(synth.stop).toHaveBeenCalledTimes(2);
    expect(shown.lit.size).toBe(0);
  });
});
