// `embed-pdf`: a PDF the document links, as a card: what it is, its name, pages and size, and a preview of its first
// pages that scrolls inside the card, drawn with pdf.js, with Expand (the card over the window, spec §7.4), Open and
// Download. The PDF is a file param, read
// in the strict frame (docs/component-files.md); Open and Download ask the host (`open`, spec §7.4), which opens or
// saves the file from where it is. pdf.js parses in a worker when it can; a strict frame allows no worker, so its parser
// runs in the page, handed to it as `pdfjsWorker`. On paper, the card's head and the first page, without the buttons.
import { draw, DrawingSheet } from "@compmd/pack/component";
import { getDocument, type PDFDocumentProxy } from "pdfjs-dist";
import * as parser from "pdfjs-dist/build/pdf.worker.min.mjs";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  /** The PDF. */
  src: File;
}

/** The classes the pack's stylesheet styles. */
export const CLASSES = {
  card: "embed-pdf",
  name: "embed-pdf-name",
  details: "embed-pdf-details",
  buttons: "embed-pdf-buttons",
  preview: "embed-pdf-preview",
  page: "embed-pdf-page",
  more: "embed-pdf-more",
} as const;

/** The pages the preview shows, at most: the rest are the PDF's own, opened whole. */
export const PREVIEW_PAGES = 5;

/** The preview's height, in CSS pixels, until the reader expands the card over the window. */
export const PREVIEW_HEIGHT = 320;

/** The space around the preview's pages, inside its height, in CSS pixels. */
const PREVIEW_PADDING = 8;

/** The widest a page shows while the card is over the window, so a page wide as a screen isn't a screen tall. */
const EXPANDED_PAGE = "60rem";

/** How far below the preview's visible part a page is drawn ahead of the reader, in CSS pixels. */
const AHEAD = 200;

/** The widest a page is drawn, in CSS pixels, when the frame doesn't say its width. */
const DEFAULT_WIDTH = 720;

/**
 * The pack's stylesheet: a button shaded under the pointer or the keyboard's focus; on paper, the head and the first
 * page whole, with no buttons, scroll or further pages.
 */
const CSS = `.${CLASSES.buttons} button:hover, .${CLASSES.buttons} button:focus-visible { background: color-mix(in srgb, currentColor 12%, transparent) !important; }
@media print {
  .${CLASSES.buttons}, .${CLASSES.more} { display: none !important; }
  .${CLASSES.card} { position: static !important; }
  .${CLASSES.preview} { height: auto !important; overflow: visible !important; }
  .${CLASSES.page} ~ .${CLASSES.page} { display: none !important; }
}`;

(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = parser;

/**
 * `bytes` as a size in the box's language, in the largest decimal unit it is at least one of: bytes written out, the
 * larger units short, with one decimal.
 *
 * @example
 * sizeText(1_500, "en"); // "1.5 kB"
 */
export function sizeText(bytes: number, lang: string): string {
  const units = ["byte", "kilobyte", "megabyte", "gigabyte"] as const;
  const unit = Math.min(units.length - 1, bytes < 1000 ? 0 : Math.floor(Math.log10(bytes) / 3));
  return new Intl.NumberFormat(lang, { style: "unit", unit: units[unit], unitDisplay: unit === 0 ? "long" : "short", maximumFractionDigits: unit === 0 ? 0 : 1 }).format(bytes / 1000 ** unit);
}

/** The words under the title: `programme.pdf · PDF · 2 pages · 1.5 kB`. */
export function detailsOf(file: File, pages: number, lang: string): string {
  const count = new Intl.NumberFormat(lang).format(pages);
  return [file.name, "PDF", `${count} ${pages === 1 ? "page" : "pages"}`, sizeText(file.size, lang)].join(" · ");
}

/** The note at the preview's end for a PDF longer than it: `7 more pages: open the PDF to see them`. */
export function moreText(rest: number): string {
  return `${String(rest)} more ${rest === 1 ? "page" : "pages"}: open the PDF to see ${rest === 1 ? "it" : "them"}`;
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
 * A page of the preview: its canvas, shaped as the page from the start, drawn when asked: once, and again only when it
 * is shown wider than it was drawn.
 */
class PreviewPage {
  readonly canvas: HTMLCanvasElement;
  #drawn: Promise<void> | undefined;
  #width: number;

  constructor(document: Document, readonly pdf: PDFDocumentProxy, readonly number: number, width: number, readonly ratio: number, label: string) {
    this.#width = width;
    this.canvas = document.createElement("canvas");
    this.canvas.className = CLASSES.page;
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute("aria-label", label);
    this.canvas.style.cssText = `display: block; width: 100%; height: auto; margin-inline: auto; aspect-ratio: ${String(ratio)}; background: #ffffff; box-shadow: 0 1px 3px rgb(0 0 0 / 0.25);`;
  }

  /** Draws the page as wide as the preview, sharp on the screen's pixels; once, however often it is asked. */
  draw(): Promise<void> {
    this.#drawn ??= this.#render();
    return this.#drawn;
  }

  /** The page shows `width` wide: drawn again at that width if it was drawn narrower, else drawn at it when asked. */
  widen(width: number): void {
    if (width <= this.#width) return;
    this.#width = width;
    // A page that can't be drawn again keeps what it showed.
    if (this.#drawn) this.#drawn = this.#drawn.then(() => this.#render()).catch(() => undefined);
  }

  async #render(): Promise<void> {
    const page = await this.pdf.getPage(this.number);
    const natural = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: (this.#width / natural.width) * (globalThis.devicePixelRatio || 1) });
    this.canvas.width = Math.ceil(viewport.width);
    this.canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas: this.canvas, viewport }).promise;
  }
}

const SVG = "http://www.w3.org/2000/svg";

/** The buttons' icons, as strokes on a 24-unit square: arrows out and in, a box with an arrow leaving it, an arrow down to a tray. */
const ICONS = {
  expand: "M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7",
  collapse: "M20 10h-6V4M14 10l6-6M4 14h6v6M10 14l-6 6",
  open: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  download: "M12 4v11M7 10l5 5 5-5M5 20h14",
} as const;

/** Shows `icon` on `element`, `label` its name for a screen reader and its hover text. */
function showIcon(element: HTMLButtonElement, icon: keyof typeof ICONS, label: string): void {
  const document = element.ownerDocument;
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "display: block; width: 1.25em; height: 1.25em;";
  const path = svg.appendChild(document.createElementNS(SVG, "path"));
  path.setAttribute("d", ICONS[icon]);
  path.setAttribute("style", "fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round;");
  element.replaceChildren(svg);
  element.setAttribute("aria-label", label);
  element.title = label;
}

/** An icon button of the card's head, named by `label` for a screen reader and on hover. */
function button(document: Document, icon: keyof typeof ICONS, label: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  showIcon(element, icon, label);
  element.style.cssText = "font: inherit; color: inherit; background: none; border: 1px solid transparent; border-radius: 6px; padding: 0.3em; cursor: pointer; line-height: 0;";
  element.addEventListener("click", onClick);
  return element;
}

/** A page with its corner folded and "PDF" on it, in the text colour: drawn, as an emoji may show as a blank. */
function pdfIcon(document: Document): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.style.cssText = "width: 2em; height: 2em; flex: none;";
  const outline = svg.appendChild(document.createElementNS(SVG, "path"));
  outline.setAttribute("d", "M5 2.75h9l4.25 4.25v14.25H5zM14 2.75V7h4.25");
  outline.setAttribute("style", "fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linejoin: round;");
  const label = svg.appendChild(document.createElementNS(SVG, "text"));
  label.setAttribute("x", "11.6");
  label.setAttribute("y", "17.5");
  label.setAttribute("text-anchor", "middle");
  label.setAttribute("style", "font: bold 5.5px sans-serif; fill: currentColor;");
  label.textContent = "PDF";
  return svg;
}

/** The card's head: the icon, the title and the details, and its buttons. */
function head(document: Document, title: string, details: string, buttons: HTMLButtonElement[]): HTMLElement {
  const element = document.createElement("div");
  element.style.cssText = "display: flex; align-items: center; gap: 0.75em; flex-wrap: wrap;";
  const text = document.createElement("div");
  text.style.cssText = "flex: 1; min-width: 12em;";
  const name = text.appendChild(document.createElement("div"));
  name.className = CLASSES.name;
  name.textContent = title;
  name.style.cssText = "font-weight: 600;";
  const line = text.appendChild(document.createElement("div"));
  line.className = CLASSES.details;
  line.textContent = details;
  line.style.cssText = "font-size: 0.85em; opacity: 0.75;";
  const row = document.createElement("div");
  row.className = CLASSES.buttons;
  row.style.cssText = "display: flex; gap: 0.4em;";
  row.append(...buttons);
  element.append(pdfIcon(document), text, row);
  return element;
}

/** Draws each of `pages` once it comes within `AHEAD` of `preview`'s visible part, as the reader scrolls. */
function drawAsSeen(preview: HTMLElement, pages: readonly PreviewPage[], signal: AbortSignal): void {
  const byCanvas = new Map(pages.map((page) => [page.canvas as Element, page]));
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries.filter((seen) => seen.isIntersecting)) {
        observer.unobserve(entry.target);
        void byCanvas.get(entry.target)?.draw().catch(() => undefined);
      }
    },
    { root: preview, rootMargin: `0px 0px ${String(AHEAD)}px 0px` },
  );
  for (const page of pages) observer.observe(page.canvas);
  signal.addEventListener("abort", () => { observer.disconnect(); }, { once: true });
}

/** The pack's stylesheet, adopted by the frame once. */
let sheet: DrawingSheet | undefined;

export default draw<Params>(async ({ src }, { fallback, signal, lang = "en", open, expand, expanded = false, onExpanded }) => {
  const document = globalThis.document;
  const pdf = await documentOf(src, signal);
  const count = pdf.numPages;
  const width = Math.min(document.documentElement.clientWidth || DEFAULT_WIDTH, DEFAULT_WIDTH * 2);

  const card = document.createElement("figure");
  card.className = CLASSES.card;
  card.setAttribute("aria-label", fallback);
  card.style.cssText = "box-sizing: border-box; margin: 0; padding: 0.75em; display: flex; flex-direction: column; gap: 0.75em; border: 1px solid color-mix(in srgb, currentColor 20%, transparent); border-radius: 8px;";

  const preview = document.createElement("div");
  preview.className = CLASSES.preview;
  preview.setAttribute("role", "region");
  preview.setAttribute("aria-label", `Preview of ${src.name}`);
  preview.tabIndex = 0;
  preview.style.cssText = `box-sizing: border-box; height: ${String(PREVIEW_HEIGHT)}px; overflow-y: auto; display: flex; flex-direction: column; gap: 0.75em; padding: ${String(PREVIEW_PADDING)}px; border-radius: 4px; background: color-mix(in srgb, currentColor 8%, transparent);`;

  const shown = Math.min(count, PREVIEW_PAGES);
  const pages: PreviewPage[] = [];
  for (let number = 1; number <= shown; number += 1) {
    const { width: pageWidth, height } = (await pdf.getPage(number)).getViewport({ scale: 1 });
    pages.push(new PreviewPage(document, pdf, number, width, pageWidth / height, `${fallback}, page ${String(number)} of ${String(count)}`));
  }
  preview.append(...pages.map((page) => page.canvas));
  if (count > shown) {
    const more = preview.appendChild(document.createElement("p"));
    more.className = CLASSES.more;
    more.textContent = moreText(count - shown);
    more.style.cssText = "margin: 0; text-align: center; font-size: 0.85em; opacity: 0.75;";
  }

  const opener = button(document, "open", `Open ${src.name}`, () => { open?.("src", "view"); });
  const download = button(document, "download", `Download ${src.name}`, () => { open?.("src", "save"); });
  // Expand shows the card over the window (spec §7.4), the preview filling it; a renderer before `expand` has none.
  let overWindow = expanded;
  const expander = button(document, "expand", "Expand the preview", () => { expand?.(!overWindow); });
  const layOut = (over: boolean) => {
    overWindow = over;
    showIcon(expander, over ? "collapse" : "expand", over ? "Collapse the preview" : "Expand the preview");
    expander.setAttribute("aria-expanded", String(over));
    // Over the window, the card fills the box, which has the window's size; out of the flow, so its size is never the
    // natural size its frame reports for the box in the page.
    card.style.position = over ? "fixed" : "";
    card.style.inset = over ? "0" : "";
    card.style.borderRadius = over ? "0" : "8px";
    preview.style.height = over ? "auto" : `${String(PREVIEW_HEIGHT)}px`;
    preview.style.flex = over ? "1 1 auto" : "";
    for (const page of pages) page.canvas.style.maxWidth = over ? EXPANDED_PAGE : "";
    // Once laid out, the pages are drawn again as wide as they now show.
    if (over) requestAnimationFrame(() => { for (const page of pages) page.widen(page.canvas.clientWidth); });
  };
  layOut(overWindow);
  onExpanded?.(layOut);

  card.append(head(document, fallback || src.name, detailsOf(src, count, lang), [...(expand ? [expander] : []), opener, download]), preview);
  await pages[0]?.draw();
  drawAsSeen(preview, pages.slice(1), signal);

  if (sheet === undefined) {
    sheet = new DrawingSheet(document.documentElement);
    sheet.replace(CSS, document.head);
  }
  return card;
});
