// `qr-code`: a link on paper. A QR code of `value`, an address or any text, drawn as SVG by `qrcode`, so it prints
// sharp at any size; a reader without the pack, or a screen reader, gets the leaf's fallback, the link itself.
import { draw, fitBox, type Fit } from "@compmd/pack/component";
import QRCode from "qrcode";

/** How much of the code may be damaged or covered and still read: about 7, 15, 25 and 30%. */
export type Level = "L" | "M" | "Q" | "H";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  /** What the code holds: an address, or any text. */
  value: string;
  level: Level;
  /** Fine print under the code: none, the use's fallback (`label`), or what the code holds (`value`). */
  caption: Caption;
  /** What `caption=value` shows, when it isn't `value` itself: a kind's fields, written for people. */
  readable?: string | null;
}

/** What the fine print under a code shows. */
export type Caption = "none" | "label" | "value";

/**
 * The fine print `caption` asks for: the fallback's text, or what the code holds as a reader types it, `readable` or
 * else `value`, an address without its `https://`; `undefined` for none.
 *
 * @example
 * captionOf({ value: "https://compmd.dev/", level: "M", caption: "value" }, "Our site"); // "compmd.dev/"
 */
export function captionOf({ value, caption, readable }: Params, fallback: string): string | undefined {
  if (caption === "label") return fallback || undefined;
  if (caption === "value") return readable ?? value.replace(/^https?:\/\//, "");
  return undefined;
}

/**
 * The modules' colours: dark on light in either colour scheme, since scanners read a code by that contrast, and many
 * don't read one inverted. The light includes the quiet zone around it, which scanners need too.
 */
export const MODULES = { dark: "#000000", light: "#ffffff" } as const;

/** The modules of empty space around the code, as the QR standard asks. */
export const QUIET_ZONE = 4;

/**
 * The SVG of `value`'s QR code at `level`: square, with its quiet zone, its modules sharp edged.
 *
 * @throws Error when `value` is empty, or holds more than a QR code can.
 */
export async function qrSvg(value: string, level: Level): Promise<string> {
  if (value === "") throw new Error("a QR code needs a `value`: the address or text it holds");
  return QRCode.toString(value, { type: "svg", errorCorrectionLevel: level, margin: QUIET_ZONE, color: MODULES });
}

/**
 * The code with `caption` under it: a grid of the code, fitted in what the caption leaves of the box, then the caption,
 * centred and wrapping. Built with the DOM, not markup, so a frame that refuses inline styles still lays it out.
 */
export function withCaption(svg: string, caption: string, fit: Fit, document: Document): HTMLElement {
  const figure = document.createElement("div");
  figure.style.cssText = "display: grid; grid-template-rows: minmax(0, 1fr) auto; width: 100%; height: 100%;";
  const template = document.createElement("template");
  template.innerHTML = svg;
  const code = template.content.querySelector("svg");
  if (code === null) throw new Error("qrcode drew no SVG");
  figure.append(fitBox(code, fit));
  const text = figure.appendChild(document.createElement("p"));
  text.className = "qr-code-caption";
  text.textContent = caption;
  text.style.cssText = "margin: 0.25em 0 0; font-size: smaller; text-align: center; overflow-wrap: anywhere;";
  return figure;
}

export default draw<Params>(
  async (params, { fit, fallback }) => {
    const svg = await qrSvg(params.value, params.level);
    const caption = captionOf(params, fallback);
    return caption === undefined ? svg : withCaption(svg, caption, fit, document);
  },
  { role: "img" },
);
