// `before-after`: two images of one scene, one over the other, and a divider the reader drags from anywhere on the
// picture (or moves with the arrow keys) to show more of either: the "before" on the divider's left, the "after" on its
// right, a round grip with two arrows on the divider saying it slides. The images are file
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
export const CLASSES = { root: "before-after", after: "before-after-after", divider: "before-after-divider", grip: "before-after-grip", handle: "before-after-handle" } as const;

/**
 * The pack's stylesheet: the grip ringed while the range has the keyboard's focus; on paper, the two images side by
 * side, with no divider or handle.
 */
const CSS = `.${CLASSES.root}:has(.${CLASSES.handle}:focus-visible) .${CLASSES.grip} { outline: 2px solid #0969da; outline-offset: 2px; }
@media print {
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

/**
 * Where a pointer at `clientX` puts the divider over a picture whose box is `box`: percent of its width from the left.
 *
 * @example
 * percentAt(150, { left: 100, width: 200 }); // 25
 */
export function percentAt(clientX: number, box: { left: number; width: number }): number {
  return box.width > 0 ? clamped(((clientX - box.left) / box.width) * 100) : 50;
}

/** Two small arrows, left and right, in a round grip: subtle, white with a shadow, as the divider is. */
const GRIP = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="#1f2328" stroke-opacity="0.7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 4 12 9 18"/><polyline points="15 6 20 12 15 18"/></svg>`;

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
  // A sideways drag is the divider's; an up or down one still scrolls the page.
  root.style.cssText = "position: relative; width: 100%; line-height: 0; overflow: hidden; touch-action: pan-y; cursor: ew-resize; user-select: none; -webkit-user-select: none;";
  first.style.cssText = "display: block; width: 100%; height: auto;";
  second.className = CLASSES.after;
  second.style.cssText = "position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover;";
  for (const image of [first, second]) image.draggable = false;
  const divider = document.createElement("div");
  divider.className = CLASSES.divider;
  divider.style.cssText = "position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: #ffffff; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.4); pointer-events: none;";
  const grip = document.createElement("div");
  grip.className = CLASSES.grip;
  grip.style.cssText = "position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 2rem; height: 2rem; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: rgb(255 255 255 / 0.85); box-shadow: 0 1px 3px rgb(0 0 0 / 0.35);";
  grip.innerHTML = GRIP;
  divider.append(grip);
  // A range over the whole picture, unseen: the arrow keys move the divider and a screen reader names it. The pointer
  // is the picture's own (below), since a range drags only from its thumb.
  const handle = document.createElement("input");
  handle.type = "range";
  handle.className = CLASSES.handle;
  handle.min = "0";
  handle.max = "100";
  handle.step = "1";
  handle.setAttribute("aria-label", "Divider: the image before on its left, after on its right");
  handle.style.cssText = "position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; pointer-events: none; appearance: none; -webkit-appearance: none;";
  const moveTo = (percent: number) => {
    const at = clamped(percent);
    handle.value = String(at);
    second.style.clipPath = clipAt(at);
    divider.style.left = `${String(at)}%`;
  };
  handle.addEventListener("input", () => {
    moveTo(Number(handle.value));
  });
  // A press anywhere on the picture puts the divider there, and the divider follows the pointer until it is released,
  // even off the picture (the pointer is captured). The range takes the focus, so the arrow keys go on from there.
  const follow = (event: PointerEvent) => {
    moveTo(percentAt(event.clientX, root.getBoundingClientRect()));
  };
  root.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    root.setPointerCapture(event.pointerId);
    handle.focus({ preventScroll: true });
    follow(event);
  });
  root.addEventListener("pointermove", (event) => {
    if (root.hasPointerCapture(event.pointerId)) follow(event);
  });
  moveTo(start);
  root.append(first, second, divider, handle);
  if (sheet === undefined) {
    sheet = new DrawingSheet(document.documentElement);
    sheet.replace(CSS, document.head);
  }
  return root;
});
