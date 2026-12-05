// `qr-code`: a link on paper. A QR code of `value`, an address or any text, drawn as SVG by `qrcode`, so it prints
// sharp at any size; a reader without the pack, or a screen reader, gets the leaf's fallback, the link itself.
import { draw } from "@compmd/pack/component";
import QRCode from "qrcode";

/** How much of the code may be damaged or covered and still read: about 7, 15, 25 and 30%. */
export type Level = "L" | "M" | "Q" | "H";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  /** What the code holds: an address, or any text. */
  value: string;
  level: Level;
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

export default draw<Params>(({ value, level }) => qrSvg(value, level), { role: "img" });
