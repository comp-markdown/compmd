import { afterEach, describe, expect, it, vi } from "vitest";
import { measureZoomViews } from "./live-zoom-views.ts";
import { ZoomView } from "./zoom-view.ts";

/** Gives `element` the layout sizes a browser would. */
function sized(element: Element, sizes: Partial<Record<"clientWidth" | "scrollWidth" | "scrollHeight", number>>): void {
  for (const [name, value] of Object.entries(sizes)) Object.defineProperty(element, name, { configurable: true, value });
}

let views: ZoomView[] = [];
afterEach(() => {
  for (const view of views) view.destroy();
  views = [];
  document.body.replaceChildren();
});

/** A view 400 wide in `document`, fitting a drawing 400 wide that a test may widen. */
function fitting(within: Document = document) {
  const view = within.body.appendChild(within.createElement("div"));
  const inside = view.appendChild(within.createElement("div"));
  const drawing = inside.appendChild(within.createElement("div"));
  sized(view, { clientWidth: 400 });
  sized(drawing, { scrollWidth: 400, scrollHeight: 100 });
  const zoom = new ZoomView(view, inside, vi.fn());
  views.push(zoom);
  zoom.start("fit");
  return { inside, drawing, zoom };
}

describe("measureZoomViews", () => {
  it("measures every view in the document at once, saying a drawing that grew changed how its view shows it", () => {
    const { inside, drawing } = fitting();
    // What a resize would measure in an animation frame, which a frame off screen never gets.
    sized(drawing, { scrollWidth: 800 });
    expect(measureZoomViews(document)).toBe(true);
    expect(inside.style.zoom).toBe("0.5");
  });

  it("says nothing changed once every view is as a measure gives it", () => {
    fitting();
    expect(measureZoomViews(document)).toBe(false);
  });

  it("measures only the views of the document it is given, and none destroyed", () => {
    const other = document.implementation.createHTMLDocument("another window");
    const { drawing: elsewhere } = fitting(other);
    sized(elsewhere, { scrollWidth: 800 });
    const { drawing: gone, zoom } = fitting();
    zoom.destroy();
    sized(gone, { scrollWidth: 800 });
    expect(measureZoomViews(document)).toBe(false);
    expect(measureZoomViews(other)).toBe(true);
  });
});
