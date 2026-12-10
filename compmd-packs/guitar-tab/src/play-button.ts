// The play button under a score: Play, then Stop while alphaTab's player plays, back to Play at the end. It waits,
// disabled, until the player has the score's MIDI, and again for each score drawn after.
import { type AlphaTabApi, synth } from "@comp-markdown/guitar-player";

/** The button's class, which paper hides: a score prints, its button doesn't. */
export const PLAY_CLASS = "guitar-tab-play";

/** What the button shows: the score not ready yet, ready, or playing. */
type ButtonState = "Loading…" | "Play" | "Stop";

/** A score's play button: `element` to place, `wait` before another score is drawn with the same player. */
export interface PlayButton {
  element: HTMLButtonElement;
  wait(): void;
}

/** The button for `api`'s player; `playing` hears whether it plays, for the cursor to show only then. */
export function playButton(api: AlphaTabApi, playing: (on: boolean) => void): PlayButton {
  const element = globalThis.document.createElement("button");
  element.type = "button";
  element.className = PLAY_CLASS;
  element.style.cssText = "font: inherit; font-size: 0.9em; padding: 0.25em 0.9em; border-radius: 999px; border: 1px solid currentColor; background: transparent; color: inherit; cursor: pointer;";
  const show = (state: ButtonState) => {
    element.textContent = state === "Play" ? "▶ Play" : state === "Stop" ? "■ Stop" : state;
    element.disabled = state === "Loading…";
    element.setAttribute("aria-pressed", String(state === "Stop"));
  };
  show("Loading…");
  api.playerReady.on(() => {
    show("Play");
  });
  api.playerStateChanged.on(({ state }) => {
    const on = state === synth.PlayerState.Playing;
    show(on ? "Stop" : "Play");
    playing(on);
  });
  element.addEventListener("click", () => {
    if (api.playerState === synth.PlayerState.Playing) api.stop();
    else api.play();
  });
  return {
    element,
    wait: () => {
      api.stop();
      show("Loading…");
    },
  };
}
