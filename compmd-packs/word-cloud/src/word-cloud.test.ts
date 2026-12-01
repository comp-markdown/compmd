// The drawing of a cloud already laid out; the layout itself measures text in a canvas, which only a browser has: the
// page test (test/page.test.ts) lays the demo's words out in Chrome and WebKit.
import { describe, expect, it } from "vitest";
import { fontOf, svgOf } from "./word-cloud.ts";

describe("svgOf", () => {
  it("draws each word as text centred on its anchor, the heaviest in the theme's accent, the rest in the text's colour, turned about its anchor", () => {
    const svg = svgOf(
      {
        words: [
          { text: "tides", size: 60, x: 0, y: 10, share: 1, rotate: 0 },
          { text: "fog", size: 13, x: 80, y: -40, share: 0, rotate: -90 },
        ],
        font: "Georgia, serif",
        box: { x: -90, y: -70, width: 200, height: 100 },
      },
      document,
    );
    expect(svg.getAttribute("viewBox")).toBe("-94 -74 208 108");
    const words = Array.from(svg.querySelectorAll("text"), (text) => [text.textContent, text.getAttribute("font-size"), text.getAttribute("font-weight"), text.getAttribute("font-family"), text.getAttribute("text-anchor"), text.getAttribute("transform")]);
    expect(words).toEqual([
      ["tides", "60", "700", "Georgia, serif", "middle", null],
      ["fog", "13", "500", "Georgia, serif", "middle", "rotate(-90 80 -40)"],
    ]);
    const [heaviest, lightest] = Array.from(svg.querySelectorAll("text"));
    expect(heaviest?.style.fill).toBe("var(--compmd-accent, #0969da)");
    expect(lightest?.style.fill).toBe("currentColor");
  });
});

describe("fontOf", () => {
  it("is the host's font for the frame's page, a system font without one", () => {
    document.body.style.fontFamily = "Georgia, serif";
    expect(fontOf(document)).toBe("Georgia, serif");
    document.body.style.fontFamily = "";
  });

  it("is the box's font where the host gives it, the use's own `font-family` among them", () => {
    document.body.style.fontFamily = "Georgia, serif";
    const type = { family: "harbour-hand, cursive", size: 16, weight: "400", style: "normal", color: "rgb(0, 0, 0)", lineHeight: "normal", letterSpacing: "normal" };
    expect(fontOf(document, type)).toBe("harbour-hand, cursive");
    expect(fontOf(document, { ...type, family: "" })).toBe("Georgia, serif");
    document.body.style.fontFamily = "";
  });
});
