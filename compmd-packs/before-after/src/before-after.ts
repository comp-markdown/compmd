// `before-after`: two images of one scene, one over the other, and a divider the reader drags (or moves with the arrow
// keys) to show more of either: the "before" on the divider's left, the "after" on its right. The images are file
// params, which reach the strict frame as files (docs/component-files.md, *Images in a component written in code*),
// shown from `blob:` URLs, which its policy allows. On paper, the two side by side.
import { draw, DrawingSheet } from "@compmd/pack/component";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  /** The image before. */
  before: File;
  /** The image after, of the same scene and shape. */
  after: File;
  /** Where the divider starts, in percent of the width from the left. */
  start: number;
}

/** The classes the pack's stylesheet styles. */
export const CLASSES = { root: "before-after", after: "before-after-after", divider: "before-after-divider", handle: "before-after-handle" } as const;

/** The pack's stylesheet: on paper, the two images side by side, with no divider or handle. */
const CSS = `@media print {
  .${CLASSES.root} { display: flex !important; gap: 0.5em; }
  .${CLASSES.root} > img { position: static !important; width: 50% !important; height: auto !important; clip-path: none !important; }
  .${CLASSES.divider}, .${CLASSES.handle} { display: none !important; }
}`;

/** `percent` held between 0 and 100, a value that isn't a number 50. */
export function clamped(percent: number): number {
  return Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : 50;
}

/**
 * The after image's clip with the divider at `percent` from the left: what lies right of it shows.
 *
 * @example
 * clipAt(30); // "inset(0 0 0 30%)"
 */
export function clipAt(percent: number): string {
  return `inset(0 0 0 ${String(clamped(percent))}%)`;
}

/** An `img` of `file`, from a `blob:` URL revoked when `signal` aborts, once it has decoded. */
async function imageOf(file: File, alt: string, signal: AbortSignal): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  signal.addEventListener("abort", () => { URL.revokeObjectURL(url); }, { once: true });
  const image = globalThis.document.createElement("img");
  image.alt = alt;
  image.src = url;
  try {
    await image.decode();
  } catch {
    throw new Error(`${file.name} isn't an image the browser can show`);
  }
  return image;
}

/** The pack's stylesheet, adopted by the frame once. */
let sheet: DrawingSheet | undefined;

export default draw<Params>(async ({ before, after, start }, { fallback, signal }) => {
  const document = globalThis.document;
  const [first, second] = await Promise.all([imageOf(before, "Before", signal), imageOf(after, "After", signal)]);
  const root = document.createElement("div");
  root.className = CLASSES.root;
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", fallback);
  // The before image gives the box its shape; the after image lies over it, the same size.
  root.style.cssText = "position: relative; width: 100%; line-height: 0; overflow: hidden; touch-action: pan-y;";
  first.style.cssText = "display: block; width: 100%; height: auto;";
  second.className = CLASSES.after;
  second.style.cssText = "position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;";
  const divider = document.createElement("div");
  divider.className = CLASSES.divider;
  divider.style.cssText = "position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: #ffffff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.4); pointer-events: none;";
  // A range over the whole picture, unseen: a pointer anywhere on it moves the divider, the arrow keys too, and a
  // screen reader names it.
  const handle = document.createElement("input");
  handle.type = "range";
  handle.className = CLASSES.handle;
  handle.min = "0";
  handle.max = "100";
  handle.step = "1";
  handle.setAttribute("aria-label", "Divider: the image before on its left, after on its right");
  handle.style.cssText = "position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize; appearance: none; -webkit-appearance: none;";
  const moveTo = (percent: number) => {
    const at = clamped(percent);
    handle.value = String(at);
    second.style.clipPath = clipAt(at);
    divider.style.left = `${String(at)}%`;
  };
  handle.addEventListener("input", () => {
    moveTo(Number(handle.value));
  });
  moveTo(start);
  root.append(first, second, divider, handle);
  if (sheet === undefined) {
    sheet = new DrawingSheet(document.documentElement);
    sheet.replace(CSS, document.head);
  }
  return root;
});
