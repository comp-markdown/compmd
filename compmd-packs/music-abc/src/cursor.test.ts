// The cursor's steps, with abcjs's timing stood in for: each event marks its notes and moves the line before them, the
// next unmarks the last, and the end of the tune, or stopping, clears both. The browser tests play a real tune.
import type { NoteTimingEvent, TuneObject } from "abcjs";
import { describe, expect, it, vi } from "vitest";

/** The timing abcjs would run: the test calls its event callback itself. */
const timing = { callback: undefined as ((event: NoteTimingEvent | null) => unknown) | undefined, start: vi.fn(), stop: vi.fn() };

vi.mock("abcjs", () => ({
  TimingCallbacks: class {
    constructor(_tune: TuneObject, options: { eventCallback: (event: NoteTimingEvent | null) => unknown }) {
      timing.callback = options.eventCallback;
    }
    start = timing.start;
    stop = timing.stop;
  },
}));

const { accentOf, colourOf, CURSOR_CLASSES, follow, ScoreCursor } = await import("./cursor.ts");

/** A score with an SVG and two notes, as abcjs draws one, and a cursor in it. */
function score() {
  const element = document.body.appendChild(document.createElement("div"));
  element.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg"><g class="abcjs-note n1"></g><g class="abcjs-note n2"></g></svg>`;
  const note = (name: string) => element.querySelector(`.${name}`) as unknown as HTMLElement;
  return { element, note, cursor: new ScoreCursor(element, "#0969da") };
}

/** An event at `left`, playing `notes`. */
const event = (left: number, notes: HTMLElement[]): NoteTimingEvent => ({ type: "event", milliseconds: 0, millisecondsPerMeasure: 2000, left, top: 10, height: 40, elements: [notes] });

const playing = (element: Element) => element.classList.contains(CURSOR_CLASSES.playing);

describe("accentOf", () => {
  it("is a blue that stands out from each scheme's ink", () => {
    expect([accentOf("light"), accentOf("dark")]).toEqual(["#0969da", "#4493f8"]);
  });
});

describe("colourOf", () => {
  it("is the colour the document gave, or the scheme's blue for none or one the browser can't read", () => {
    vi.stubGlobal("CSS", { supports: (_property: string, value: string) => value === "#d1242f" });
    try {
      expect([colourOf("#d1242f", "light"), colourOf(undefined, "dark"), colourOf("tomatoe", "light")]).toEqual(["#d1242f", "#4493f8", "#0969da"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("ScoreCursor", () => {
  it("marks the playing notes and draws the line just before them, in the accent colour", () => {
    const { element, note, cursor } = score();
    cursor.show(event(50, [note("n1")]));
    expect(playing(note("n1"))).toBe(true);
    const line = element.querySelector(`svg > .${CURSOR_CLASSES.line}`);
    expect(["x", "y", "width", "height"].map((name) => line?.getAttribute(name))).toEqual(["46", "10", "2", "40"]);
    expect(line?.getAttribute("style")).toContain("fill: #0969da");
  });

  it("moves on: the next event's notes marked, the last's not, one line", () => {
    const { element, note, cursor } = score();
    cursor.show(event(50, [note("n1")]));
    cursor.show(event(90, [note("n2")]));
    expect([playing(note("n1")), playing(note("n2"))]).toEqual([false, true]);
    expect(element.querySelectorAll(`.${CURSOR_CLASSES.line}`)).toHaveLength(1);
    expect(element.querySelector(`.${CURSOR_CLASSES.line}`)?.getAttribute("x")).toBe("86");
  });

  it("clears at the tune's end", () => {
    const { element, note, cursor } = score();
    cursor.show(event(50, [note("n1")]));
    cursor.show(null);
    expect(playing(note("n1"))).toBe(false);
    expect(element.querySelector(`.${CURSOR_CLASSES.line}`)).toBeNull();
    cursor.show(event(50, [note("n2")]));
    cursor.show({ type: "end", milliseconds: 4000, millisecondsPerMeasure: 2000 });
    expect(element.querySelector(`.${CURSOR_CLASSES.line}`)).toBeNull();
  });

  it("marks the notes of an event without a place, with no line", () => {
    const { element, note, cursor } = score();
    cursor.show({ type: "event", milliseconds: 0, millisecondsPerMeasure: 2000, elements: [[note("n1")]] });
    expect(playing(note("n1"))).toBe(true);
    expect(element.querySelector(`.${CURSOR_CLASSES.line}`)).toBeNull();
  });
});

describe("follow", () => {
  it("starts abcjs's timing, shows each event, and clears when stopped", () => {
    const { element, note, cursor } = score();
    const following = follow({} as TuneObject, cursor);
    expect(timing.start).toHaveBeenCalled();
    expect(timing.callback?.(event(50, [note("n1")]))).toBeUndefined();
    expect(playing(note("n1"))).toBe(true);
    following.stop();
    expect(timing.stop).toHaveBeenCalled();
    expect(playing(note("n1"))).toBe(false);
    expect(element.querySelector(`.${CURSOR_CLASSES.line}`)).toBeNull();
  });
});
