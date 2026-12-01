// `word-cloud`: words sized by their weight, from data rows (docs/first-components.md, item 10b), laid out by d3-cloud
// and drawn as SVG, strict. A leaf: its label names the drawing and is its fallback. Its look is the host's theme: the
// heaviest words in its accent (`--compmd-accent`), the rest in the text's colour by weight, in the host's font; words
// turn by `turns` (not `rotate`, the common param that turns the component's box). The words stay text, so the cloud prints and reads in light and dark.
import { draw, type DrawContext } from "@compmd/pack/component";
import { cloudOf, DEFAULT_FONT, type Cloud, type Turns } from "./layout.ts";
import { wordsOf, type Row } from "./words.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  rows: Row[];
  text: string;
  size: string;
  turns: Turns;
}

const SVG = "http://www.w3.org/2000/svg";

/** The words heavy enough to take the accent: the top quarter of the weights. */
const ACCENTED = 0.75;

/** The theme's accent, with the spec's default where the host sets none (§9.4). */
const ACCENT = "var(--compmd-accent, #0969da)";

/**
 * The font the cloud is measured and drawn in: its box's (`type`, the host's font where the box is, or the one its use
 * sets with `font-family`), or else the frame page's, or a system font.
 */
export const fontOf = (document: Document, type?: DrawContext["type"]): string => type?.family || getComputedStyle(document.body).fontFamily || DEFAULT_FONT;

/**
 * Waits for the faces of `font` the cloud draws in, so it is measured in them and not in the fallback that shows while
 * a document's own font loads. A face that can't be had leaves the fallback, as the page shows it.
 */
async function facesOf(font: string, document: Document): Promise<void> {
  await Promise.all(["500", "700"].map((weight) => document.fonts.load(`${weight} 16px ${font}`))).catch(() => undefined);
}

/**
 * `cloud` as an SVG: its words in the text's colour, the heavier ones bolder and less faded, the heaviest in the
 * theme's accent, each turned about its anchor. Colours go through the CSSOM, which a strict frame allows.
 */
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
    text.setAttribute("font-family", cloud.font);
    text.setAttribute("font-size", String(word.size));
    text.setAttribute("font-weight", word.share > 0.5 ? "700" : "500");
    if (word.rotate !== 0) text.setAttribute("transform", `rotate(${String(word.rotate)} ${String(word.x)} ${String(word.y)})`);
    text.style.fill = word.share >= ACCENTED ? ACCENT : "currentColor";
    text.style.fillOpacity = word.share >= ACCENTED ? "1" : (0.55 + 0.45 * word.share).toFixed(2);
  }
  return svg;
}

export default draw<Params>(
  async (params, { type }) => {
    const words = wordsOf(params.rows, { text: params.text, size: params.size });
    if (words.length === 0) throw new Error(`no row has a word in \`${params.text}\` and a weight above 0 in \`${params.size}\``);
    const font = fontOf(document, type);
    await facesOf(font, document);
    return svgOf(cloudOf(words, params.turns, font), document);
  },
  { role: "img" },
);
