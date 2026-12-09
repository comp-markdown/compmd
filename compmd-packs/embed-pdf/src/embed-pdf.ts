// `embed-pdf`: a PDF the document links, drawn in place a page at a time with pdf.js, with Previous and Next and the
// page's number. The PDF is a file param, read in the strict frame (docs/component-files.md). pdf.js parses in a worker
// when it can; a strict frame allows no worker, so its parser runs in the page, handed to it as `pdfjsWorker`. On
// paper, the page shown, without the buttons.
import { draw, DrawingSheet } from "@compmd/pack/component";
import { getDocument, RenderingCancelledException, type PDFDocumentProxy, type RenderTask } from "pdfjs-dist";
import * as parser from "pdfjs-dist/build/pdf.worker.min.mjs";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  /** The PDF. */
  src: File;
  /** The page shown first, counted from 1. */
  page: number;
}

/** The classes the pack's stylesheet styles. */
export const CLASSES = { root: "embed-pdf", page: "embed-pdf-page", bar: "embed-pdf-bar", count: "embed-pdf-count" } as const;

/** The pack's stylesheet: on paper, the page alone. */
const CSS = `@media print {
  .${CLASSES.bar} { display: none !important; }
  .${CLASSES.root} { border: none !important; }
}`;

/** The widest a page is drawn, in CSS pixels, when the frame doesn't say its width. */
const DEFAULT_WIDTH = 720;

(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = parser;

/**
 * `page` held to the document's pages: a number between 1 and `count`, the first page for one that isn't a number.
 *
 * @example
 * pageIn(9, 4); // 4
 */
export function pageIn(page: number, count: number): number {
  return Number.isFinite(page) ? Math.min(count, Math.max(1, Math.round(page))) : 1;
}

/** The words under the page: "Page 2 of 5". */
export function countText(page: number, count: number): string {
  return `Page ${String(page)} of ${String(count)}`;
}

/** The PDF in `file`, parsed; destroyed when `signal` aborts. */
async function documentOf(file: File, signal: AbortSignal): Promise<PDFDocumentProxy> {
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()), useWasm: false, isOffscreenCanvasSupported: false });
  signal.addEventListener("abort", () => { void task.destroy(); }, { once: true });
  try {
    return await task.promise;
  } catch {
    throw new Error(`${file.name} isn't a PDF pdf.js can read`);
  }
}

/**
 * Draws the pages of `pdf` on `canvas`, one at a time, as wide as `width` CSS pixels, sharp on the screen's pixels.
 * pdf.js draws one page on a canvas at a time: a page asked for while another draws cancels it.
 */
class PageCanvas {
  #drawing: RenderTask | undefined;

  constructor(readonly pdf: PDFDocumentProxy, readonly canvas: HTMLCanvasElement, readonly width: number) {}

  /** The pages asked for so far: a page whose data comes after a later page was asked for isn't drawn. */
  #asked = 0;

  async draw(number: number): Promise<void> {
    const asked = ++this.#asked;
    const page = await this.pdf.getPage(number);
    if (asked !== this.#asked) return;
    const natural = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: (this.width / natural.width) * (globalThis.devicePixelRatio || 1) });
    this.#drawing?.cancel();
    this.canvas.width = Math.ceil(viewport.width);
    this.canvas.height = Math.ceil(viewport.height);
    this.canvas.style.aspectRatio = `${String(natural.width)} / ${String(natural.height)}`;
    const drawing = page.render({ canvas: this.canvas, viewport });
    this.#drawing = drawing;
    try {
      await drawing.promise;
    } catch (error) {
      if (!(error instanceof RenderingCancelledException)) throw error;
    }
  }
}

/** A button of the bar. */
function button(document: Document, text: string, label: string): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = text;
  element.setAttribute("aria-label", label);
  element.style.cssText = "font: inherit; color: inherit; background: none; border: 1px solid currentColor; border-radius: 999px; padding: 0.15em 0.8em; cursor: pointer;";
  return element;
}

/** The pack's stylesheet, adopted by the frame once. */
let sheet: DrawingSheet | undefined;

export default draw<Params>(async ({ src, page }, { fallback, signal }) => {
  const document = globalThis.document;
  const pdf = await documentOf(src, signal);
  const count = pdf.numPages;
  const width = Math.min(document.documentElement.clientWidth || DEFAULT_WIDTH, DEFAULT_WIDTH * 2);

  const root = document.createElement("figure");
  root.className = CLASSES.root;
  root.setAttribute("aria-label", fallback);
  root.style.cssText = "margin: 0; border: 1px solid color-mix(in srgb, currentColor 20%, transparent); border-radius: 6px; overflow: hidden;";
  const canvas = root.appendChild(document.createElement("canvas"));
  canvas.className = CLASSES.page;
  canvas.setAttribute("role", "img");
  canvas.style.cssText = "display: block; width: 100%; height: auto; background: #ffffff;";

  const bar = root.appendChild(document.createElement("figcaption"));
  bar.className = CLASSES.bar;
  bar.style.cssText = "display: flex; align-items: center; justify-content: center; gap: 0.75em; padding: 0.5em; font-size: 0.9em;";
  const previous = button(document, "‹ Previous", "Previous page");
  const shown = document.createElement("span");
  shown.className = CLASSES.count;
  shown.setAttribute("aria-live", "polite");
  const next = button(document, "Next ›", "Next page");
  bar.append(previous, shown, next);

  const pages = new PageCanvas(pdf, canvas, width);
  let current = pageIn(page, count);
  const show = async (number: number) => {
    current = number;
    shown.textContent = countText(current, count);
    canvas.setAttribute("aria-label", `${fallback}, ${countText(current, count).toLowerCase()}`);
    previous.disabled = current === 1;
    next.disabled = current === count;
    await pages.draw(current);
  };
  previous.addEventListener("click", () => { void show(current - 1); });
  next.addEventListener("click", () => { void show(current + 1); });
  if (count === 1) bar.hidden = true;
  await show(current);

  if (sheet === undefined) {
    sheet = new DrawingSheet(document.documentElement);
    sheet.replace(CSS, document.head);
  }
  return root;
});
