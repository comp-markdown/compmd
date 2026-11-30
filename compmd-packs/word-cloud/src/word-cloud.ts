// `word-cloud`: words sized by their weight, from data rows (docs/first-components.md, item 10b), laid out by d3-cloud
// and drawn as SVG, strict. A leaf: its label names the drawing and is its fallback. The words stay text, in the
// page's colour, so the cloud prints and reads in light and dark.
import { draw } from "@compmd/pack/component";
import { cloudOf, FONT, type Cloud } from "./layout.ts";
import { wordsOf, type Row } from "./words.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  rows: Row[];
  text: string;
  size: string;
}

const SVG = "http://www.w3.org/2000/svg";

/** `cloud` as an SVG: its words in the text's colour, the heavier ones bolder and less faded. */
export function svgOf(cloud: Cloud, document: Document): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  const margin = 4;
  const { x, y, width, height } = cloud.box;
  svg.setAttribute("viewBox", `${String(x - margin)} ${String(y - margin)} ${String(width + 2 * margin)} ${String(height + 2 * margin)}`);
  for (const word of cloud.words) {
    const text = svg.appendChild(document.createElementNS(SVG, "text"));
    text.textContent = word.text;
    text.setAttribute("x", String(word.x));
    text.setAttribute("y", String(word.y));
    text.setAttribute("text-anchor", "middle");
    text.setAttribute("font-family", FONT);
    text.setAttribute("font-size", String(word.size));
    text.setAttribute("font-weight", word.share > 0.5 ? "700" : "500");
    text.setAttribute("fill", "currentColor");
    text.setAttribute("fill-opacity", (0.55 + 0.45 * word.share).toFixed(2));
  }
  return svg;
}

export default draw<Params>(
  (params) => {
    const words = wordsOf(params.rows, { text: params.text, size: params.size });
    if (words.length === 0) throw new Error(`no row has a word in \`${params.text}\` and a weight above 0 in \`${params.size}\``);
    return svgOf(cloudOf(words), document);
  },
  { role: "img" },
);
