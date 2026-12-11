import { afterEach, describe, expect, it, vi } from "vitest";
import { NATURAL_HEIGHT, NATURAL_WIDTH, VIEW_SCALE } from "./control-rules.ts";
import { MAX_SCALE, naturalSizeOf, ZoomView } from "./zoom-view.ts";

/** Gives `element` the layout sizes a browser would. */
function sized(element: Element, sizes: Partial<Record<"clientWidth" | "clientHeight" | "scrollWidth" | "scrollHeight", number>>): void {
  for (const [name, value] of Object.entries(sizes)) Object.defineProperty(element, name, { configurable: true, value });
}

let views: ZoomView[] = [];
afterEach(() => {
  for (const view of views) view.destroy();
  views = [];
  document.body.replaceChildren();
});

/** A view 400 by 300 holding a drawing 800 by 200 in a scrolling element, as a pack's is. */
function setup(onZoom = vi.fn()) {
  const view = document.body.appendChild(document.createElement("div"));
  const inside = view.appendChild(document.createElement("div"));
  const drawing = inside.appendChild(document.createElement("div"));
  sized(view, { clientWidth: 400, clientHeight: 300 });
  sized(drawing, { scrollWidth: 800, scrollHeight: 200 });
  const zoom = new ZoomView(view, inside, onZoom);
  views.push(zoom);
  zoom.measure();
  return { view, inside, drawing, zoom, onZoom };
}

describe("naturalSizeOf", () => {
  it("takes the largest scroll size a few levels down and the inside's height, at scale 1, the column's width and the box's height, and puts the inside back", () => {
    const inside = document.createElement("div");
    const deep = inside.appendChild(document.createElement("div")).appendChild(document.createElement("div"));
    sized(deep, { scrollWidth: 640, scrollHeight: 90 });
    const tooDeep = deep.appendChild(document.createElement("div")).appendChild(document.createElement("div"));
    sized(tooDeep, { scrollWidth: 5000 });
    inside.style.zoom = "2";
    inside.style.setProperty(VIEW_SCALE, "2");
    inside.style.inlineSize = "900px";
    inside.style.blockSize = "48px";
    const heights: string[] = [];
    inside.getBoundingClientRect = () => {
      heights.push(inside.style.zoom + inside.style.getPropertyValue(VIEW_SCALE) + inside.style.blockSize);
      return new DOMRect(0, 0, 400, 48);
    };
    expect(naturalSizeOf(inside)).toEqual({ width: 640, height: 90, layoutHeight: 48 });
    expect(heights).toEqual([""]);
    expect(inside.style.zoom).toBe("2");
    expect(inside.style.getPropertyValue(VIEW_SCALE)).toBe("2");
    expect(inside.style.inlineSize).toBe("900px");
    expect(inside.style.blockSize).toBe("48px");
  });

  it("takes the size an element declares, not what it holds: a frame as wide as the box once doesn't keep it so", () => {
    const inside = document.createElement("div");
    const sizer = inside.appendChild(document.createElement("div"));
    sizer.style.setProperty(NATURAL_WIDTH, "640px");
    sizer.style.setProperty(NATURAL_HEIGHT, "90px");
    sized(sizer, { scrollWidth: 1250, scrollHeight: 400 });
    sized(sizer.appendChild(document.createElement("iframe")), { scrollWidth: 1250, scrollHeight: 400 });
    expect(naturalSizeOf(inside)).toMatchObject({ width: 640, height: 90 });
  });
});

describe("ZoomView", () => {
  it("starts at the natural size: the inside as wide as the drawing, the view scrolling it", () => {
    const { inside, zoom } = setup();
    zoom.start("natural");
    expect(zoom.scale).toBe(1);
    expect(inside.style.zoom).toBe("");
    expect(inside.style.inlineSize).toBe("800px");
  });

  it("gives the inside its scale as a custom property, for a frame in it, while it isn't 1", () => {
    const { inside, zoom } = setup();
    zoom.start("natural");
    expect(inside.style.getPropertyValue(VIEW_SCALE)).toBe("");
    zoom.zoomIn();
    expect(inside.style.getPropertyValue(VIEW_SCALE)).toBe("1.25");
    zoom.zoomOut();
    expect(inside.style.getPropertyValue(VIEW_SCALE)).toBe("");
  });

  it("starts fitting the box's width, and keeps fitting as the box resizes", () => {
    const { view, inside, zoom } = setup();
    zoom.start("fit");
    expect(zoom.scale).toBe(0.5);
    expect(inside.style.zoom).toBe("0.5");
    expect(inside.style.inlineSize).toBe("800px");
    sized(view, { clientWidth: 200 });
    zoom.measure();
    expect(zoom.scale).toBe(0.25);
  });

  it("never fits above the natural size in the page", () => {
    const { drawing, zoom } = setup();
    sized(drawing, { scrollWidth: 100 });
    zoom.measure();
    expect(zoom.fitScale).toBe(1);
  });

  it("zooms in by steps of 1.25 up to 4, out down to the fit, and says the scale it gives", () => {
    const { zoom, onZoom } = setup();
    zoom.start("natural");
    zoom.zoomIn();
    expect(zoom.scale).toBe(1.25);
    expect(onZoom).toHaveBeenLastCalledWith(1.25, "in");
    for (let i = 0; i < 20; i++) zoom.zoomIn();
    expect(zoom.scale).toBe(MAX_SCALE);
    for (let i = 0; i < 20; i++) zoom.zoomOut();
    expect(zoom.scale).toBe(0.5);
    expect(onZoom).toHaveBeenLastCalledWith(0.5, "out");
  });

  it("sizes the inside so a scaled drawing that fits doesn't scroll", () => {
    const { drawing, inside, zoom } = setup();
    sized(drawing, { scrollWidth: 100 });
    zoom.measure();
    zoom.zoomIn();
    expect(inside.style.inlineSize).toBe("320px");
  });

  it("keeps the inside's height at 1 while it is scaled, and gives it back to the box's rules at 1", () => {
    const { inside, zoom } = setup();
    inside.getBoundingClientRect = () => new DOMRect(0, 0, 400, 48);
    zoom.start("natural");
    zoom.measure();
    expect(inside.style.blockSize).toBe("");
    zoom.zoomIn();
    expect(inside.style.blockSize).toBe("48px");
    zoom.zoomOut();
    expect(inside.style.blockSize).toBe("");
  });

  it("fits a drawing to the window's width and height, up to 4, and gives the page's scale back", () => {
    const { view, zoom } = setup();
    zoom.start("natural");
    zoom.zoomIn();
    sized(view, { clientWidth: 1600, clientHeight: 1000 });
    zoom.enterWindow();
    expect(zoom.scale).toBe(2);
    zoom.zoomOut();
    expect(zoom.scale).toBe(2);
    sized(view, { clientWidth: 400, clientHeight: 300 });
    zoom.leaveWindow();
    expect(zoom.scale).toBe(1.25);
  });

  it("lays a drawing fitted to the window's height out at the window's width, not wider: one as wide as its box would grow taller, and fit smaller, each time", () => {
    const { view, drawing, inside, zoom } = setup();
    sized(drawing, { scrollWidth: 400, scrollHeight: 1200 });
    sized(view, { clientWidth: 1600, clientHeight: 600 });
    zoom.start("fit");
    zoom.enterWindow();
    expect(zoom.scale).toBe(0.5);
    expect(inside.style.inlineSize).toBe("1600px");
  });

  it("zooms by +, = , - and 0 while the view has focus, only with the zoom control", () => {
    const { view, zoom, onZoom } = setup();
    zoom.start("natural");
    const press = (key: string) => view.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    press("+");
    expect(onZoom).not.toHaveBeenCalled();
    zoom.keys = true;
    press("+");
    press("=");
    expect(zoom.scale).toBe(1.5625);
    press("-");
    expect(zoom.scale).toBe(1.25);
    press("0");
    expect(zoom.scale).toBe(0.5);
    expect(onZoom).toHaveBeenLastCalledWith(0.5, "fit");
  });

  it("scrolls by the arrow keys while the view has focus, and leaves them to the page at its edge", () => {
    const { view } = setup();
    sized(view, { scrollWidth: 800, scrollHeight: 300 });
    const press = (key: string) => {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      view.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(press("ArrowRight")).toBe(true);
    expect(view.scrollLeft).toBe(40);
    expect(press("ArrowLeft")).toBe(true);
    expect(view.scrollLeft).toBe(0);
    expect(press("ArrowLeft")).toBe(false);
    expect(press("ArrowDown")).toBe(false);
    expect(press("ArrowUp")).toBe(false);
  });

  it("is focusable while the view is larger than the box", () => {
    const { view, zoom } = setup();
    sized(view, { scrollWidth: 800, scrollHeight: 300 });
    zoom.start("natural");
    expect(view.tabIndex).toBe(0);
    sized(view, { scrollWidth: 400 });
    zoom.fit();
    expect(view.hasAttribute("tabindex")).toBe(false);
  });

  it("fits at 1 a drawing not laid out yet", () => {
    const { drawing, zoom } = setup();
    sized(drawing, { scrollWidth: 0, scrollHeight: 0 });
    zoom.measure();
    expect(zoom.fitScale).toBe(1);
  });
});
