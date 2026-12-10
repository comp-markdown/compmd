// `guitar-tab`: draws a guitar tab or a score with alphaTab, from a Guitar Pro (3 to 8) or MusicXML file, its `src`, or
// from alphaTex, its `tex`, which the pack's ```alphatex renderer gives. alphaTab runs in the frame with its workers off,
// which a strict frame doesn't allow, and its music font, Bravura, from the pack as a `blob:` URL, which it does. It
// lays the score out at its box's width, and again when the width changes. Drawing only: playing needs a worker.
// alphaTab's core comes from the library pack the guitar packs share; its music font is the pack's own.
import bravura from "@coderline/alphatab/font/Bravura.woff2?inline";
import { AlphaTabApi, FontFileFormat, type json } from "@comp-markdown/guitar-player";
import { component, type Scheme } from "@compmd/pack/component";

/** The params, as the signatures in `index.comp.md` declare them. */
export interface Params {
  /** A Guitar Pro or MusicXML file. */
  src?: File | null;
  /** alphaTex: the ```alphatex block's text. */
  tex?: string | null;
}

/** The notes' and the tab's colour in `scheme`: the page's text colour, close to it, rather than alphaTab's black. */
export function inkOf(scheme: Scheme): string {
  return scheme === "dark" ? "#e6edf3" : "#1f2328";
}

/** The staff lines' colour in `scheme`: lighter than the notes, as alphaTab draws them. */
export function linesOf(scheme: Scheme): string {
  return scheme === "dark" ? "#7d8590" : "#a5a5a5";
}

/** The bytes of `dataUrl`, a base64 `data:` URL. */
export function bytesOf(dataUrl: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(",") + 1)), (char) => char.charCodeAt(0));
}

/** Bravura as a `blob:` URL, made once per frame: a strict frame loads fonts from `blob:`, not `data:`. */
let font: string | undefined;
const fontUrl = () => (font ??= URL.createObjectURL(new Blob([bytesOf(bravura)], { type: "font/woff2" })));

/**
 * alphaTab's settings in `scheme`: no workers, no player, every part drawn at once, Bravura from the pack, and no
 * logging, since what goes wrong reaches the host through `context.fail`.
 */
export function settingsOf(scheme: Scheme, fontSource: string): json.SettingsJson {
  const ink = inkOf(scheme);
  return {
    core: { useWorkers: false, enableLazyLoading: false, logLevel: "none", smuflFontSources: new Map([[FontFileFormat.Woff2, fontSource]]) },
    player: { playerMode: "disabled" },
    display: {
      resources: { mainGlyphColor: ink, scoreInfoColor: ink, barSeparatorColor: ink, barNumberColor: linesOf(scheme), staffLineColor: linesOf(scheme), secondaryGlyphColor: `${ink}66` },
    },
  };
}

/** What alphaTab draws from `params`: the file's bytes, or the alphaTex. */
async function scoreOf({ src, tex }: Params): Promise<Uint8Array | string> {
  if (src) return new Uint8Array(await src.arrayBuffer());
  if (tex !== undefined && tex !== null && tex.trim() !== "") return tex;
  throw new Error("guitar-tab needs `src`, a Guitar Pro or MusicXML file, or alphaTex");
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Draws `data` with `api`: settled once alphaTab has drawn it, or refused it with its error. */
function drawWith(api: AlphaTabApi, data: Uint8Array | string): Promise<void> {
  let stops: (() => void)[] = [];
  return new Promise<void>((resolve, reject) => {
    stops = [api.renderFinished.on(() => { resolve(); }), api.error.on(reject)];
    if (typeof data === "string") api.tex(data);
    else if (!api.load(data)) reject(new Error("it isn't a file alphaTab reads"));
  }).finally(() => {
    for (const stop of stops) stop();
  });
}

export default component<Params>((target, context) => {
  const document = target.ownerDocument;
  const score = document.createElement("div");
  score.className = "guitar-tab";
  score.setAttribute("role", "img");
  score.setAttribute("aria-label", context.fallback.text);
  target.replaceChildren(score);
  let scheme = context.scheme;
  let api = new AlphaTabApi(score, settingsOf(scheme, fontUrl()));
  /** The latest draw, so an older one that ends later is ignored. */
  let latest = 0;

  const show = (params: Params) => {
    const draw = ++latest;
    const drawn = scoreOf(params).then((data) => (draw === latest ? drawWith(api, data) : undefined));
    context.busy(drawn);
    drawn.catch((error: unknown) => {
      if (draw === latest) context.fail(`alphaTab couldn't draw this: ${messageOf(error)}`);
    });
  };

  show(context.params);
  return {
    update: (params) => {
      score.setAttribute("aria-label", context.fallback.text);
      if (context.scheme !== scheme) {
        scheme = context.scheme;
        api.destroy();
        api = new AlphaTabApi(score, settingsOf(scheme, fontUrl()));
      }
      // A failure left the fallback in the box: the score goes back into it.
      if (score.parentNode !== target) target.replaceChildren(score);
      show(params);
    },
    destroy: () => {
      latest += 1;
      api.destroy();
    },
  };
});
