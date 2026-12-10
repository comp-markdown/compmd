// `guitar-tab`: draws a guitar tab or a score with alphaTab, from a Guitar Pro (3 to 8) or MusicXML file, its `src`, or
// from alphaTex, its `tex`, which the pack's ```alphatex renderer gives, and plays it when the reader presses its play
// button. alphaTab runs in the frame with its workers off, which a strict frame doesn't allow, and its music font,
// Bravura, from the pack as a `blob:` URL, which it does. It lays the score out at its box's width, and again when the
// width changes. Its player makes its synth in a worker too: the pack gives it one made on the frame's thread instead
// (docs/music-playback.md, decision 5), and alphaTab's cursor follows the playing in the pack's colours.
// alphaTab's core and its SoundFont come from the library pack the guitar packs share; its music font is the pack's own.
import bravura from "@coderline/alphatab/font/Bravura.woff2?inline";
import { AlphaTabApi, FontFileFormat, frameSynth, type json, type model, PlayerMode } from "@comp-markdown/guitar-player";
import { component, DrawingSheet, type Scheme } from "@compmd/pack/component";
import { PLAY_CLASS, playButton } from "./play-button.ts";
import { setSound, type Sound } from "./sound.ts";
import { DEFAULT_TEMPO, givesTempo, setTempo } from "./tempo.ts";

/** The params, as the signatures in `index.comp.md` declare them. */
export interface Params {
  /** A Guitar Pro or MusicXML file. */
  src?: File | null;
  /** alphaTex: the ```alphatex block's text. */
  tex?: string | null;
  /** Whether the score has a play button; only `false` leaves it out. */
  play?: boolean | null;
  /** The instrument every track plays on; the file's own without it. */
  sound?: Sound | null;
  /** The playing beat's line, a CSS colour; a blue for the scheme without one. */
  cursor?: string | null;
  /** The playing notes' colour, a CSS colour; a blue for the scheme without one. */
  highlight?: string | null;
}

/** The notes' and the tab's colour in `scheme`: the page's text colour, close to it, rather than alphaTab's black. */
export function inkOf(scheme: Scheme): string {
  return scheme === "dark" ? "#e6edf3" : "#1f2328";
}

/** The staff lines' colour in `scheme`: lighter than the notes, as alphaTab draws them. */
export function linesOf(scheme: Scheme): string {
  return scheme === "dark" ? "#7d8590" : "#a5a5a5";
}

/** The cursor's and the playing notes' colour in `scheme` when the document gives none: music-abc's blue. */
export function accentOf(scheme: Scheme): string {
  return scheme === "dark" ? "#4493f8" : "#0969da";
}

/**
 * The colour the document gave, `given`, when the browser reads it as one, or else the accent in `scheme`: a typo
 * leaves the cursor its default rather than none.
 */
export function colourOf(given: string | null | undefined, scheme: Scheme): string {
  return typeof given === "string" && CSS.supports("color", given) ? given : accentOf(scheme);
}

/** The bytes of `dataUrl`, a base64 `data:` URL. */
export function bytesOf(dataUrl: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), (char) => char.charCodeAt(0));
}

/** Bravura as a `blob:` URL, made once per frame: a strict frame loads fonts from `blob:`, not `data:`. */
let font: string | undefined;
const fontUrl = () => (font ??= URL.createObjectURL(new Blob([bytesOf(bravura)], { type: "font/woff2" })));

/**
 * alphaTab's settings in `scheme`: no workers, every part drawn at once, Bravura from the pack, and no logging, since
 * what goes wrong reaches the host through `context.fail`. The player starts off, to be given its synth first; its
 * cursor follows the playing, without scrolling the frame or answering clicks on the score.
 */
export function settingsOf(scheme: Scheme, fontSource: string): json.SettingsJson {
  return {
    core: { useWorkers: false, enableLazyLoading: false, logLevel: "none", smuflFontSources: new Map([[FontFileFormat.Woff2, fontSource]]) },
    player: { playerMode: "disabled", enableCursor: true, enableUserInteraction: false, scrollMode: "off" },
    display: displayOf(scheme),
  };
}

/** alphaTab's display settings in `scheme`: its colours. */
export function displayOf(scheme: Scheme): json.DisplaySettingsJson {
  const ink = inkOf(scheme);
  return {
    resources: { mainGlyphColor: ink, scoreInfoColor: ink, barSeparatorColor: ink, barNumberColor: linesOf(scheme), staffLineColor: linesOf(scheme), secondaryGlyphColor: `${ink}66` },
  };
}

/** The class on a drawing while it plays: its cursor shows only then. */
const PLAYING_CLASS = "guitar-tab-playing";
const CURSOR_PROPERTY = "--guitar-tab-cursor";
const HIGHLIGHT_PROPERTY = "--guitar-tab-highlight";

/**
 * The pack's stylesheet, for the elements alphaTab's cursor adds without a style: the beat's line, its bar faintly, and
 * the playing notes, on the screen while the score plays (alphaTab leaves the last notes marked when it stops). On
 * paper, no button and no cursor; for a reader who prefers reduced motion, the notes marked without the moving line.
 * alphaTab sets the cursor's `display` on the element itself, so hiding it takes `!important`.
 */
const CSS_TEXT = `.guitar-tab:not(.${PLAYING_CLASS}) .at-cursors { visibility: hidden; }
.guitar-tab .at-cursor-beat { background: var(${CURSOR_PROPERTY}); }
.guitar-tab .at-cursor-bar { background: color-mix(in srgb, var(${CURSOR_PROPERTY}) 12%, transparent); }
@media screen { .${PLAYING_CLASS} .at-highlight, .${PLAYING_CLASS} .at-highlight * { fill: var(${HIGHLIGHT_PROPERTY}); stroke: var(${HIGHLIGHT_PROPERTY}); } }
@media print { .${PLAY_CLASS}, .guitar-tab .at-cursors { display: none !important; } }
@media (prefers-reduced-motion: reduce) { .guitar-tab .at-cursor-beat { display: none !important; } }`;

/** The pack's stylesheet, adopted by the frame once. */
let sheet: DrawingSheet | undefined;

/** What alphaTab draws from `params`: the file's bytes, or the alphaTex. */
async function scoreOf({ src, tex }: Params): Promise<Uint8Array | string> {
  if (src) return new Uint8Array(await src.arrayBuffer());
  if (tex !== undefined && tex !== null && tex.trim() !== "") return tex;
  throw new Error("guitar-tab needs `src`, a Guitar Pro or MusicXML file, or alphaTex");
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Sets up `score`, read from `source`, to play: on `sound`, if given, and at the default tempo if `source` gives none. */
export function setUpPlaying(score: model.Score, source: Uint8Array | string, sound: Sound | null | undefined): void {
  if (sound) setSound(score, sound);
  if (!givesTempo(source)) setTempo(score, DEFAULT_TEMPO);
}

/**
 * Draws `data` with `api`: settled once alphaTab has drawn it, or refused it with its error. The score is set up to play
 * as alphaTab reads it, before it makes the score's MIDI.
 */
function drawWith(api: AlphaTabApi, data: Uint8Array | string, sound: Sound | null | undefined): Promise<void> {
  let stops: (() => void)[] = [];
  return new Promise<void>((resolve, reject) => {
    stops = [
      api.scoreLoaded.on((score) => {
        setUpPlaying(score, data, sound);
      }),
      api.renderFinished.on(() => {
        resolve();
      }),
      api.error.on(reject),
    ];
    if (typeof data === "string") api.tex(data);
    else if (!api.load(data)) reject(new Error("it isn't a file alphaTab reads"));
  }).finally(() => {
    for (const stop of stops) stop();
  });
}

/** alphaTab in `score` in `scheme`, its player off until `withPlayer` turns it on. */
function alphaTabIn(score: HTMLElement, scheme: Scheme): AlphaTabApi {
  const api = new AlphaTabApi(score, settingsOf(scheme, fontUrl()));
  // alphaTab asks for its synth here, which would start a worker; the player then takes one made on this thread.
  api.uiFacade.createWorkerPlayer = frameSynth;
  return api;
}

/** Turns `api`'s player on, playing on a synth made on the frame's thread, or off, with no synth and no SoundFont. */
function withPlayer(api: AlphaTabApi, on: boolean): void {
  api.settings.player.playerMode = on ? PlayerMode.EnabledSynthesizer : PlayerMode.Disabled;
  api.updateSettings();
}

/** Whether `params` asks for a play button: unless `play` is false. */
const playsFor = (params: Params) => params.play !== false;

export default component<Params>((target, context) => {
  const document = target.ownerDocument;
  if (sheet === undefined) {
    sheet = new DrawingSheet(document.documentElement);
    sheet.replace(CSS_TEXT, document.head);
  }
  const drawing = document.createElement("div");
  drawing.className = "guitar-tab";
  const score = drawing.appendChild(document.createElement("div"));
  score.setAttribute("role", "img");
  score.setAttribute("aria-label", context.fallback.text);
  target.replaceChildren(drawing);
  let scheme = context.scheme;
  const api = alphaTabIn(score, scheme);
  const button = playButton(api, (on) => drawing.classList.toggle(PLAYING_CLASS, on));
  let plays = false;
  /** The player and its button, on or off as `params` asks. */
  const playAs = (params: Params) => {
    if (playsFor(params) === plays) return;
    plays = playsFor(params);
    if (!plays) api.stop();
    withPlayer(api, plays);
    if (plays) drawing.append(button.element);
    else button.element.remove();
  };
  playAs(context.params);
  /** The latest draw, so an older one that ends later is ignored. */
  let latest = 0;

  const show = (params: Params) => {
    drawing.style.setProperty(CURSOR_PROPERTY, colourOf(params.cursor, scheme));
    drawing.style.setProperty(HIGHLIGHT_PROPERTY, colourOf(params.highlight, scheme));
    const draw = ++latest;
    const drawn = scoreOf(params).then((data) => (draw === latest ? drawWith(api, data, params.sound) : undefined));
    context.busy(drawn);
    drawn.catch((error: unknown) => {
      if (draw === latest) context.fail(`alphaTab couldn't draw this: ${messageOf(error)}`);
    });
  };

  show(context.params);
  return {
    update: (params) => {
      score.setAttribute("aria-label", context.fallback.text);
      button.wait();
      playAs(params);
      if (context.scheme !== scheme) {
        scheme = context.scheme;
        api.settings.fillFromJson({ display: displayOf(scheme) });
        api.updateSettings();
      }
      // A failure left the fallback in the box: the score goes back into it.
      if (drawing.parentNode !== target) target.replaceChildren(drawing);
      show(params);
    },
    destroy: () => {
      latest += 1;
      api.destroy();
    },
  };
});
