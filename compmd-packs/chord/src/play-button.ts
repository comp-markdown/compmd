// The play button under a diagram: Play, then Stop while the chord rings, back to Play at its end. Each string's mark
// lights as the synth sounds it, and all clear at the end.
import { play, type Performance } from "./player.ts";
import type { StringMarks } from "./string-marks.ts";

/** The button's class, which paper hides: a diagram prints, its button doesn't. */
export const PLAY_CLASS = "chord-play";

/** What the button shows: ready, or playing. */
type ButtonState = "Play" | "Stop";

/**
 * The button that plays `tex`, lighting in `marks` each string whose key, in `pitches` (from the lowest string), the
 * synth sounds. `signal` stops it when the diagram is drawn again or goes.
 */
export function playButton(tex: string, marks: StringMarks, pitches: readonly (number | undefined)[], signal: AbortSignal): HTMLButtonElement {
  const button = globalThis.document.createElement("button");
  button.type = "button";
  button.className = PLAY_CLASS;
  button.style.cssText = "font: inherit; font-size: 0.9em; padding: 0.25em 0.9em; border-radius: 999px; border: 1px solid currentColor; background: transparent; color: inherit; cursor: pointer;";
  let playing: Performance | undefined;
  const show = (state: ButtonState) => {
    button.textContent = state === "Play" ? "▶ Play" : "■ Stop";
    button.setAttribute("aria-pressed", String(state === "Stop"));
  };
  show("Play");
  button.addEventListener("click", () => {
    if (playing !== undefined) {
      playing.stop();
      return;
    }
    const performance = play(tex, (key) => {
      pitches.forEach((pitch, string) => {
        if (pitch === key) marks.light(string);
      });
    });
    playing = performance;
    show("Stop");
    void performance.ended.then(() => {
      marks.clear();
      playing = undefined;
      show("Play");
    });
  });
  signal.addEventListener("abort", () => playing?.stop(), { once: true });
  return button;
}
