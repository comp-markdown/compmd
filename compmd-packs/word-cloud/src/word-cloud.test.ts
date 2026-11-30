// The drawing of a cloud already laid out; the layout itself measures text in a canvas, which only a browser has: the
// page test (test/page.test.ts) lays the demo's words out in Chrome and WebKit.
import { describe, expect, it } from "vitest";
import { svgOf } from "./word-cloud.ts";

describe("svgOf", () => {
  it("draws each word as text in the page's colour, centred on its anchor, the heavier bolder, in a box around them all", () => {
    const svg = svgOf(
      {
        words: [
          { text: "tides", size: 60, x: 0, y: 10, share: 1 },
          { text: "fog", size: 13, x: 80, y: -40, share: 0 },
        ],
        box: { x: -90, y: -70, width: 200, height: 100 },
      },
      document,
    );
    expect(svg.getAttribute("viewBox")).toBe("-94 -74 208 108");
    const words = Array.from(svg.querySelectorAll("text"), (text) => [text.textContent, text.getAttribute("font-size"), text.getAttribute("font-weight"), text.getAttribute("fill"), text.getAttribute("text-anchor")]);
    expect(words).toEqual([
      ["tides", "60", "700", "currentColor", "middle"],
      ["fog", "13", "500", "currentColor", "middle"],
    ]);
  });
});
