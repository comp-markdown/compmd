// A box's controls (docs/box-controls.md): what the renderer builds in a block's outer box when it has any. A component
// owns everything in its `target`, so the controls can't be in there: the box holds the view, which scrolls, the
// inside in it, where the drawing is (the component's `target`, or a `box`'s blocks), and, beside the view, the
// toolbar in the box's top end corner, the hand tool's layer and the live region. The box keeps its params and classes.
import type { ControlParams, ZoomStart } from "./control-params.ts";
import { HAS_CONTROLS, INSIDE, VIEW } from "./control-rules.ts";
import { ControlToolbar, UNNAMED } from "./control-toolbar.ts";
import { HandTool } from "./hand-tool.ts";
import { WindowOverlay } from "./window-overlay.ts";
import { ZoomView, type ZoomAction } from "./zoom-view.ts";

const NONE: ControlParams = { zoom: false, expand: false, start: "natural" };

/**
 * The controls of `box`, built in it: the drawing goes in {@link inside}. Whether a box has controls changes only when
 * its document is edited (`controls` is never an expression), so a box that gains or loses them is built again; an
 * update changes which controls it has, where its view starts and its drawing's name.
 *
 * @example
 * const viewer = new DrawingViewer(box, controlsOf(node.params)!, "Draft, then review");
 * mount(viewer.inside, context);
 * viewer.destroy();
 */
export class DrawingViewer {
  /** Where the drawing is: scaled, and scrolled in the view. */
  readonly inside: HTMLElement;
  readonly #toolbar: ControlToolbar;
  readonly #zoom: ZoomView;
  readonly #hand: HandTool;
  readonly #overlay: WindowOverlay;
  #controls: ControlParams = NONE;
  /** Where the view started, so an update that doesn't change it keeps what the reader did. */
  #start: ZoomStart | undefined;
  #label = UNNAMED;

  /** `insideClass` is a class the inside takes besides its own: a component's grid. */
  constructor(box: HTMLElement, controls: ControlParams, label: string, insideClass?: string) {
    const document = box.ownerDocument;
    box.classList.add(HAS_CONTROLS);
    const view = document.createElement("div");
    view.className = VIEW;
    this.inside = view.appendChild(document.createElement("div"));
    this.inside.classList.add(INSIDE, ...(insideClass ? [insideClass] : []));
    this.#toolbar = new ControlToolbar(document, {
      zoomIn: () => {
        this.#zoom.zoomIn();
      },
      zoomOut: () => {
        this.#zoom.zoomOut();
      },
      fit: () => {
        this.#zoom.fit();
      },
      pan: () => {
        this.#hand.toggle();
      },
      expand: () => {
        if (this.#overlay.isOpen) this.#overlay.close();
        else this.#overlay.open();
      },
    });
    this.#zoom = new ZoomView(view, this.inside, (scale, action) => {
      this.#zoomed(scale, action);
    });
    this.#hand = new HandTool(box, view, () => {
      this.#show();
    });
    this.#overlay = new WindowOverlay(
      box,
      (open) => {
        if (open) this.#zoom.enterWindow();
        else this.#zoom.leaveWindow();
        this.#show();
      },
      () => this.#toolbar.expandButton,
    );
    box.append(this.#toolbar.element, view, this.#hand.layer, this.#toolbar.status);
    this.update(controls, label);
  }

  /** The box's controls and its drawing's name now: none takes the toolbar away and puts the view back at 1. */
  update(controls: ControlParams | undefined, label: string): void {
    const next = controls ?? NONE;
    if (next.start !== this.#start) {
      this.#start = next.start;
      this.#zoom.start(next.start);
    }
    this.#controls = next;
    this.#label = label.trim() === "" ? UNNAMED : label.trim();
    this.#zoom.keys = next.zoom;
    if (!next.zoom) this.#hand.off();
    if (!next.expand) this.#overlay.close();
    this.#show();
  }

  destroy(): void {
    this.#overlay.destroy();
    this.#zoom.destroy();
    this.#hand.destroy();
  }

  #zoomed(scale: number, action: ZoomAction): void {
    this.#toolbar.announce(scale);
    if (action === "fit") this.#hand.off();
  }

  #show(): void {
    this.#toolbar.show({ zoom: this.#controls.zoom, expand: this.#controls.expand, label: this.#label, panning: this.#hand.on, expanded: this.#overlay.isOpen });
  }
}
