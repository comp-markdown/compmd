// The toolbar's icons: inline SVG in the button's text colour, hidden from screen readers, which read the button's name.

const NS = "http://www.w3.org/2000/svg";

/** The icons, each one SVG path's data on a 16 by 16 grid, stroked. */
const PATHS = {
  zoomIn: "M7 4v6M4 7h6M11 11l3.5 3.5M12 7A5 5 0 1 1 2 7a5 5 0 0 1 10 0Z",
  zoomOut: "M4 7h6M11 11l3.5 3.5M12 7A5 5 0 1 1 2 7a5 5 0 0 1 10 0Z",
  fit: "M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4M5 5h6v6H5Z",
  pan: "M5.5 8V3.5a1 1 0 0 1 2 0V7.5M7.5 7V2.5a1 1 0 0 1 2 0V7.5M9.5 7.5V3.5a1 1 0 0 1 2 0V9M5.5 8 4.5 6.5a1 1 0 0 0-1.7 1L5 11.5c1 2 2.5 3 4.5 3 2.2 0 3.5-1.6 3.5-4V6a1 1 0 0 0-2 0",
  expand: "M9 2h5v5M14 2 9 7M7 14H2V9M2 14l5-5",
  close: "M4 4l8 8M12 4l-8 8",
} as const;

/** An icon of the toolbar. */
export type IconName = keyof typeof PATHS;

/**
 * The icon `name` as an `svg` element of `document`, `aria-hidden`.
 *
 * @example
 * button.replaceChildren(iconOf(document, "zoomIn"));
 */
export function iconOf(document: Document, name: IconName): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.5");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  const path = svg.appendChild(document.createElementNS(NS, "path"));
  path.setAttribute("d", PATHS[name]);
  return svg;
}
