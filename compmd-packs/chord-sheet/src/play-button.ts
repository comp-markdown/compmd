// The play button above a sheet: Play, then Stop while it plays, back to Play at the end. As the synth reaches each
// chord, the cursor marks it and its line; the end, Stop, or the sheet drawn again clears them.
import { midiOf, play, type Performance } from "./player.ts";
import type { SheetCursor } from "./sheet-cursor.ts";
import { type ChordSpan, type SongBar, spanAt } from "./song-bars.ts";

/** The button's class, which paper hides: a sheet prints, its button doesn't. */
export const PLAY_CLASS = "chord-sheet-play";

/** What the button shows: ready, or playing. */
type ButtonState = "Play" | "Stop";

/**
 * The button that plays `tex`, the alphaTex of `bars`, moving `cursor` to each chord as it plays. `signal` stops it when
 * the sheet is drawn again or goes.
 */
export function playButton(tex: string, bars: readonly SongBar[], cursor: SheetCursor, signal: AbortSignal): HTMLButtonElement {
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
    let shown: ChordSpan | undefined;
    const performance = play(midiOf(tex), ({ bar, beat }) => {
      const span = spanAt(bars, bar, beat);
      if (span === undefined || span === shown) return;
      shown = span;
      cursor.show(span.place);
    });
    playing = performance;
    show("Stop");
    void performance.ended.then(() => {
      cursor.clear();
      playing = undefined;
      show("Play");
    });
  });
  signal.addEventListener("abort", () => playing?.stop(), { once: true });
  return button;
}
