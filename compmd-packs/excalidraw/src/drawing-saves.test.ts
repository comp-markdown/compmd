// A drawing's saves on a fake clock: written once the reader pauses, one at a time, never when the file holds the
// text already, and a refusal shown until the next save.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DrawingSaves, SAVE_PAUSE, type SaveState } from "./drawing-saves.ts";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

/** Saves whose writes are recorded, each settled by the test: `settle()` ends the oldest, `refuse()` refuses it. */
function saves() {
  const written: string[] = [];
  const states: SaveState[] = [];
  const pending: { resolve: () => void; reject: (error: Error) => void }[] = [];
  const drawing = new DrawingSaves(
    (text) =>
      new Promise<void>((resolve, reject) => {
        written.push(text);
        pending.push({ resolve, reject });
      }),
    (state) => states.push(state),
  );
  const settle = async () => {
    pending.shift()?.resolve();
    await vi.advanceTimersByTimeAsync(0);
  };
  const refuse = async (message: string) => {
    pending.shift()?.reject(new Error(message));
    await vi.advanceTimersByTimeAsync(0);
  };
  return { drawing, written, states, settle, refuse };
}

describe("DrawingSaves", () => {
  it("writes the drawing once the reader pauses, with its latest text", async () => {
    const { drawing, written, states, settle } = saves();
    drawing.known("empty");
    drawing.changed("v1", () => "one stroke");
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE - 100);
    drawing.changed("v2", () => "two strokes");
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE - 1);
    expect(written).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(written).toEqual(["two strokes"]);
    await settle();
    expect(states).toEqual([{ kind: "saved" }]);
  });

  it("saves nothing for a change of the view alone, told with the last change's key", async () => {
    const { drawing, written } = saves();
    drawing.known("drawing", "v1");
    drawing.changed("v1", () => "drawing, scrolled");
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE);
    expect(written).toEqual([]);
  });

  it("saves nothing when the drawing's text is what the file holds", async () => {
    const { drawing, written } = saves();
    drawing.known("drawing");
    drawing.changed("v2", () => "drawing");
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE);
    expect(written).toEqual([]);
  });

  it("writes one save at a time, the newest text once the one running ends", async () => {
    const { drawing, written, settle } = saves();
    drawing.changed("v1", () => "one");
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE);
    drawing.changed("v2", () => "two");
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE);
    drawing.changed("v3", () => "three");
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE);
    expect(written).toEqual(["one"]);
    await settle();
    await settle();
    expect(written).toEqual(["one", "three"]);
  });

  it("tells a refusal, and writes the same text again at the next change, as the file doesn't hold it", async () => {
    const { drawing, written, states, refuse, settle } = saves();
    drawing.changed("v1", () => "stroke");
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE);
    await refuse("Saving needs the reader's click, touch or key first");
    expect(states).toEqual([{ kind: "refused", message: "Saving needs the reader's click, touch or key first" }]);
    drawing.changed("v2", () => "stroke");
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE);
    await settle();
    expect(written).toEqual(["stroke", "stroke"]);
    expect(states.at(-1)).toEqual({ kind: "saved" });
  });

  it("drops the save waiting for its pause on cancel, and when the file changes under it", async () => {
    const { drawing, written } = saves();
    drawing.changed("v1", () => "mine");
    drawing.cancel();
    drawing.changed("v2", () => "mine again");
    drawing.known("theirs", "v3");
    await vi.advanceTimersByTimeAsync(SAVE_PAUSE);
    expect(written).toEqual([]);
  });
});
