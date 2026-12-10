// `music-abc`: draws a ```music-abc block, a tune in ABC notation, its text the `code` param, as sheet music with
// abcjs, and plays it when the reader presses its play button, offline, on the piano the pack ships. A reader without
// the pack sees the ABC.
import { renderAbc, type TuneObject } from "abcjs";
import { draw, DrawingSheet, type Scheme } from "@compmd/pack/component";
import { colourOf, CURSOR_CLASSES, follow, HIGHLIGHT_PROPERTY, ScoreCursor } from "./cursor.ts";
import { play, type Performance } from "./player.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  /** The tune in ABC notation: the code block's text, or the leaf's param. */
  code: string;
  /** Whether the score has a play button. */
  play: boolean;
  /** The line's colour as the tune plays, a CSS colour; a blue for the scheme without one. */
  cursor?: string;
  /** The playing notes' colour, a CSS colour; a blue for the scheme without one. */
  highlight?: string;
}

/** The notes' and staves' colour in `scheme`: the page's text colour, close to it, rather than abcjs's black. */
export function inkOf(scheme: Scheme): string {
  return scheme === "dark" ? "#e6edf3" : "#1f2328";
}

/** The play button's class, which paper hides: a score prints, its button doesn't. */
const PLAY = "music-abc-play";

/**
 * The pack's stylesheet: the playing notes in the highlight colour on the screen; on paper, no button and no cursor;
 * and for a reader who prefers reduced motion, the notes marked without a moving line.
 */
const CSS = `@media screen { .${CURSOR_CLASSES.playing}, .${CURSOR_CLASSES.playing} * { fill: var(${HIGHLIGHT_PROPERTY}); } }
@media print { .${PLAY}, .${CURSOR_CLASSES.line} { display: none; } }
@media (prefers-reduced-motion: reduce) { .${CURSOR_CLASSES.line} { display: none; } }`;

/**
 * The tune `code` drawn as abcjs draws it, in `ink`, sized to its box's width, in `target`.
 *
 * @throws Error when abcjs finds no tune, or warns about the ABC (what it read as a tune may then be anything: in
 *   prose, every letter A to G is a note), with its first warning.
 */
export function engrave(target: HTMLElement, code: string, ink: string): TuneObject {
  // abcjs types its result as one tune, but may give none.
  const tunes: readonly TuneObject[] = renderAbc(target, code, { responsive: "resize", foregroundColor: ink, add_classes: true });
  const tune = tunes[0];
  // abcjs writes its warnings as HTML, the place in the line marked up.
  const warning = tune?.warnings?.[0]?.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
  if (tune === undefined || tune.lines.length === 0 || warning !== undefined) throw new Error(`abcjs couldn't read this tune${warning === undefined ? "" : `: ${warning}`}`);
  return tune;
}

/** The play button for `tune`: Play, then Stop while it plays, `cursor` following it, back to Play at its end. */
function playButton(tune: TuneObject, cursor: ScoreCursor, signal: AbortSignal): HTMLButtonElement {
  const button = globalThis.document.createElement("button");
  button.type = "button";
  button.className = PLAY;
  button.style.cssText = "font: inherit; font-size: 0.9em; padding: 0.25em 0.9em; border-radius: 999px; border: 1px solid currentColor; background: transparent; color: inherit; cursor: pointer;";
  let playing: Performance | undefined;
  const show = (label: "Play" | "Stop" | "Loading…") => {
    button.textContent = label === "Play" ? "▶ Play" : label === "Stop" ? "■ Stop" : label;
    button.disabled = label === "Loading…";
    button.setAttribute("aria-pressed", String(label === "Stop"));
  };
  show("Play");
  button.addEventListener("click", () => {
    if (playing !== undefined) {
      playing.stop();
      return;
    }
    show("Loading…");
    void play(tune).then(
      (performance) => {
        playing = performance;
        show("Stop");
        const following = follow(tune, cursor);
        void performance.ended.then(() => {
          following.stop();
          playing = undefined;
          show("Play");
        });
      },
      () => {
        show("Play");
      },
    );
  });
  signal.addEventListener("abort", () => playing?.stop(), { once: true });
  return button;
}

/** The pack's stylesheet, adopted by the frame once. */
let sheet: DrawingSheet | undefined;

export default draw<Params>(
  ({ code, play, cursor, highlight }, { scheme, fallback, signal }) => {
    const document = globalThis.document;
    const drawing = document.createElement("div");
    drawing.className = "music-abc";
    const score = drawing.appendChild(document.createElement("div"));
    score.setAttribute("role", "img");
    score.setAttribute("aria-label", fallback);
    const tune = engrave(score, code, inkOf(scheme));
    if (play) {
      drawing.style.setProperty(HIGHLIGHT_PROPERTY, colourOf(highlight, scheme));
      drawing.append(playButton(tune, new ScoreCursor(score, colourOf(cursor, scheme)), signal));
    }
    if (sheet === undefined) {
      sheet = new DrawingSheet(document.documentElement);
      sheet.replace(CSS, document.head);
    }
    return drawing;
  },
);
