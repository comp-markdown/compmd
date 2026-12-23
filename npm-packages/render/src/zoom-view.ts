// The view of a box with controls (docs/box-controls.md, decision 4): the inside, scaled by CSS `zoom`, in the view,
// which scrolls it. The drawing keeps its natural size: the inside is as wide as the drawing, or as the view where the
// drawing is narrower, so at 1 a drawing wider than the box scrolls, and below 1 it is laid out at its size and shown
// smaller. Fitting scales it down to the box's width; in the window (expanded), to the window's width and height. The
// scale is on the inside as `VIEW_SCALE` too, by which a frame in it is scaled from outside instead.
import type { ZoomStart } from "./control-params.ts";
import { HELD_HEIGHT, HELD_WIDTH, NATURAL_HEIGHT, NATURAL_WIDTH, VIEW_SCALE } from "./control-rules.ts";
import { forgetZoomView, registerZoomView } from "./live-zoom-views.ts";

/** The largest scale, 4 times the natural size. */
export const MAX_SCALE = 4;
/** How much each *Zoom in* scales up and each *Zoom out* down. */
export const ZOOM_STEP = 1.25;
/** How far an arrow key scrolls the focused view, in CSS pixels: Chrome's own step. */
const ARROW_STEP = 40;
/** Each arrow key's way, across and down. */
const ARROWS: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
/** How far down from the inside the drawing's own scrolling element is looked for (a pack's drawing scrolls itself). */
const DEPTH = 3;

/** A drawing's size at scale 1, in CSS pixels; 0 when it isn't laid out. */
export interface NaturalSize {
  width: number;
  height: number;
  /**
   * The inside's height at scale 1 as the box lays it out: the drawing's, or the box's own where it has one
   * (`height=3rem`), the drawing fitted in it as without controls. A scaled inside keeps it, so zooming scales it.
   */
  layoutHeight: number;
}

/** What the reader asked for: each announces the scale it gives. */
export type ZoomAction = "in" | "out" | "fit";

/** `inside` and its elements down to `DEPTH` levels below it. */
function measuredIn(inside: Element): Element[] {
  const elements: Element[] = [];
  const visit = (element: Element, depth: number) => {
    elements.push(element);
    if (depth < DEPTH) for (const child of element.children) visit(child, depth + 1);
  };
  visit(inside, 0);
  return elements;
}

/** The size `element` declares as the drawing's natural size (`NATURAL_WIDTH`, `NATURAL_HEIGHT`), if it declares one. */
function declaredSizeOf(element: Element): { width: number; height: number } | undefined {
  const { style } = element as Partial<ElementCSSInlineStyle>;
  const width = Number.parseFloat(style?.getPropertyValue(NATURAL_WIDTH) ?? "");
  if (!Number.isFinite(width)) return undefined;
  const height = Number.parseFloat(style?.getPropertyValue(NATURAL_HEIGHT) ?? "");
  return { width, height: Number.isFinite(height) ? height : 0 };
}

/**
 * The largest scroll size of `inside` and its elements down to `DEPTH` levels; an element that declares the drawing's
 * natural size counts by it, and what it holds doesn't.
 */
function scrollSizeOf(inside: Element): { width: number; height: number } {
  const size = { width: 0, height: 0 };
  const visit = (element: Element, depth: number) => {
    const declared = declaredSizeOf(element);
    const { width, height } = declared ?? { width: element.scrollWidth, height: element.scrollHeight };
    size.width = Math.max(size.width, width);
    size.height = Math.max(size.height, height);
    if (declared === undefined && depth < DEPTH) for (const child of element.children) visit(child, depth + 1);
  };
  visit(inside, 0);
  return size;
}

/**
 * The drawing's natural size: the largest scroll size of `inside` and its elements a few levels down (or the size an
 * element declares), and the inside's own height, measured with `inside` at its column's width and its box's height
 * and at scale 1, then put back as it was.
 *
 * @example
 * const { width } = naturalSizeOf(inside);
 */
export function naturalSizeOf(inside: HTMLElement): NaturalSize {
  const { zoom, inlineSize, blockSize } = inside.style;
  const scale = inside.style.getPropertyValue(VIEW_SCALE);
  inside.style.zoom = "";
  inside.style.removeProperty(VIEW_SCALE);
  inside.style.inlineSize = "";
  inside.style.blockSize = "";
  const size = { ...scrollSizeOf(inside), layoutHeight: inside.getBoundingClientRect().height };
  inside.style.zoom = zoom;
  if (scale !== "") inside.style.setProperty(VIEW_SCALE, scale);
  inside.style.inlineSize = inlineSize;
  inside.style.blockSize = blockSize;
  return size;
}

/**
 * Runs `resize`, which may leave the inside smaller for a moment, with `view` keeping what it can scroll until the end,
 * so where it is scrolled to, and a smooth scroll under way, aren't clamped by a size that never shows.
 */
function holdingScroll(view: HTMLElement, resize: () => void): void {
  // A scroll size is rounded: a pixel more never clamps a view at its end.
  if (view.scrollWidth > view.clientWidth) view.style.setProperty(HELD_WIDTH, `${String(view.scrollWidth + 1)}px`);
  if (view.scrollHeight > view.clientHeight) view.style.setProperty(HELD_HEIGHT, `${String(view.scrollHeight + 1)}px`);
  resize();
  view.style.removeProperty(HELD_WIDTH);
  view.style.removeProperty(HELD_HEIGHT);
}

/**
 * The view's scale and the inside's size, kept as the box and the drawing resize. Its scale starts where `zoom` says
 * (`start`); a view that fits keeps fitting as the box resizes, until the reader zooms. With `keys`, `+` (or `=`), `-`
 * and `0` zoom in, out and to fit while the view has focus, and the arrow keys scroll it. The view is focusable while it
 * is larger than the box.
 *
 * @example
 * const zoom = new ZoomView(view, inside, (scale) => announce(scale));
 * zoom.start("fit");
 * zoom.zoomIn();
 */
export class ZoomView {
  readonly #view: HTMLElement;
  readonly #inside: HTMLElement;
  readonly #onZoom: (scale: number, action: ZoomAction) => void;
  readonly #resizes: ResizeObserver | undefined;
  readonly #mutations: MutationObserver | undefined;
  #natural: NaturalSize = { width: 0, height: 0, layoutHeight: 0 };
  #scale = 1;
  /** Whether the scale follows the fit as the box and the drawing resize. */
  #fitting = false;
  /** Whether the box shows over the whole window, where fitting is to its width and height. */
  #window = false;
  /** The scale the page had before the window took the box, given back when it closes. */
  #pageScale: { scale: number; fitting: boolean } | undefined;
  #frame: number | undefined;
  /** Whether `+`, `-` and `0` zoom. */
  keys = false;

  constructor(view: HTMLElement, inside: HTMLElement, onZoom: (scale: number, action: ZoomAction) => void) {
    this.#view = view;
    this.#inside = inside;
    this.#onZoom = onZoom;
    const window = view.ownerDocument.defaultView;
    if (window?.ResizeObserver) {
      this.#resizes = new window.ResizeObserver(() => {
        this.#schedule();
      });
    }
    if (window?.MutationObserver) {
      this.#mutations = new window.MutationObserver(() => {
        this.#observe();
        // The drawing's first size is measured at once: a frame, and a resize's callback with it, may be held back
        // (WebKit throttles a frame it thinks is hidden), and a view that fits would show the drawing whole until then.
        if (this.#natural.width === 0) this.measure();
        else this.#schedule();
      });
      this.#mutations.observe(inside, { childList: true, subtree: true });
    }
    this.#observe();
    view.addEventListener("keydown", this.#onKey);
    registerZoomView(this);
  }

  /** The view's scale: 1 is the drawing's natural size. */
  get scale(): number {
    return this.#scale;
  }

  /** The scale that fits the drawing: to the box's width, never above 1; in the window, to its width and height. */
  get fitScale(): number {
    const { width, height } = this.#natural;
    if (width <= 0) return 1;
    const across = this.#view.clientWidth / width;
    if (!this.#window) return Math.min(1, across);
    return Math.min(MAX_SCALE, across, height > 0 ? this.#view.clientHeight / height : MAX_SCALE);
  }

  /** Starts the view where `zoom` says: at the natural size, or fitting, measuring the drawing it holds. */
  start(start: ZoomStart): void {
    this.#fitting = start === "fit";
    this.#scale = 1;
    this.measure();
  }

  /**
   * Measures the drawing again and sizes the inside for it, and says whether the inside's size or scale changed. The
   * view keeps where it was scrolled to, and a scroll under way goes on.
   */
  measure(): boolean {
    const shown = this.#inside.style.cssText;
    holdingScroll(this.#view, () => {
      this.#natural = naturalSizeOf(this.#inside);
      if (this.#fitting) this.#scale = this.fitScale;
      this.#size();
    });
    this.#focusable();
    return this.#inside.style.cssText !== shown;
  }

  zoomIn(): void {
    this.#zoom(Math.min(MAX_SCALE, this.#scale * ZOOM_STEP), "in");
  }

  zoomOut(): void {
    this.#zoom(Math.max(this.fitScale, this.#scale / ZOOM_STEP), "out");
  }

  fit(): void {
    this.#zoom(this.fitScale, "fit");
  }

  /** The box shows over the whole window: the drawing fits it, and the page's scale is kept for {@link leaveWindow}. */
  enterWindow(): void {
    this.#pageScale = { scale: this.#scale, fitting: this.#fitting };
    this.#window = true;
    this.#fitting = true;
    this.measure();
  }

  /** The box is back in the page, with the scale it had there. */
  leaveWindow(): void {
    this.#window = false;
    const { scale, fitting } = this.#pageScale ?? { scale: 1, fitting: false };
    this.#pageScale = undefined;
    this.#fitting = fitting;
    this.#scale = scale;
    this.measure();
  }

  /** The document the view is in, whose window measures it before it settles. */
  get document(): Document {
    return this.#view.ownerDocument;
  }

  destroy(): void {
    forgetZoomView(this);
    this.#resizes?.disconnect();
    this.#mutations?.disconnect();
    if (this.#frame !== undefined) this.#view.ownerDocument.defaultView?.cancelAnimationFrame(this.#frame);
    this.#view.removeEventListener("keydown", this.#onKey);
  }

  #zoom(scale: number, action: ZoomAction): void {
    this.#scale = scale;
    this.#fitting = action === "fit" || scale === this.fitScale;
    this.#size();
    this.#focusable();
    this.#onZoom(scale, action);
  }

  /**
   * Scales the inside and sizes it for the drawing. At 1 the inside is the view's height (the rules' 100%), which `zoom`
   * doesn't scale: a scaled inside keeps its height at 1.
   */
  #size(): void {
    const { width, layoutHeight } = this.#natural;
    const across = this.#view.clientWidth;
    this.#inside.style.zoom = this.#scale === 1 ? "" : String(this.#scale);
    if (this.#scale === 1) this.#inside.style.removeProperty(VIEW_SCALE);
    else this.#inside.style.setProperty(VIEW_SCALE, String(this.#scale));
    const sized = width > 0 && (this.#scale !== 1 || width > across);
    // `zoom` scales the inside's own width too: at a scale above 1 it is the view's width over the scale, so the
    // drawing doesn't scroll in the window where it fits. Below 1 it is never wider than the view's: a drawing as wide
    // as its box, fitted to the window's height, would grow taller with it and be fitted smaller each time.
    this.#inside.style.inlineSize = sized ? `${String(Math.max(width, across / Math.max(1, this.#scale)))}px` : "";
    this.#inside.style.blockSize = this.#scale !== 1 && layoutHeight > 0 ? `${String(layoutHeight)}px` : "";
  }

  /** Makes the view focusable while it is larger than the box. */
  #focusable(): void {
    const view = this.#view;
    const larger = view.scrollWidth > view.clientWidth + 1 || view.scrollHeight > view.clientHeight + 1;
    if (larger) view.tabIndex = 0;
    else view.removeAttribute("tabindex");
  }

  /**
   * Scrolls the view a step the arrow's way, as a browser does a focused scroller (which Safari's doesn't always);
   * whether it could. At its edge it doesn't, so the page scrolls instead, as nested scrollers chain.
   */
  #pan([across, down]: readonly [number, number]): boolean {
    const view = this.#view;
    const room = across !== 0 ? (across > 0 ? view.scrollWidth - view.clientWidth - view.scrollLeft : view.scrollLeft) : down > 0 ? view.scrollHeight - view.clientHeight - view.scrollTop : view.scrollTop;
    if (room < 1) return false;
    view.scrollLeft += across * ARROW_STEP;
    view.scrollTop += down * ARROW_STEP;
    return true;
  }

  /** Watches the box's view and the drawing's elements, which change as the drawing does. */
  #observe(): void {
    const resizes = this.#resizes;
    if (!resizes) return;
    resizes.disconnect();
    resizes.observe(this.#view);
    for (const element of measuredIn(this.#inside).slice(1)) resizes.observe(element);
  }

  /** Measures at the next frame: sizing the inside in a resize's own callback would resize what it observes again. */
  #schedule(): void {
    const window = this.#view.ownerDocument.defaultView;
    if (this.#frame !== undefined || !window) return;
    this.#frame = window.requestAnimationFrame(() => {
      this.#frame = undefined;
      this.measure();
    });
  }

  readonly #onKey = (event: KeyboardEvent): void => {
    if (event.target !== this.#view || event.ctrlKey || event.metaKey || event.altKey) return;
    const arrow = ARROWS[event.key];
    if (arrow) {
      if (this.#pan(arrow)) event.preventDefault();
      return;
    }
    if (!this.keys) return;
    if (event.key === "+" || event.key === "=") this.zoomIn();
    else if (event.key === "-") this.zoomOut();
    else if (event.key === "0") this.fit();
    else return;
    event.preventDefault();
  };
}
