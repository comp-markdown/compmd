// A stand-in for a drawing the sandbox frames (`@compmd/sandbox`'s `use.ts` and `sizer.ts`): the box's one row made
// all of it, a sizer holding an invisible block of the drawing's natural size, and over it, as the frame is, an
// element of the sizer's size whose document draws an SVG fitted by the box's `fit` (`@compmd/pack`'s `fitBox`): at
// least its natural width where the author didn't size the box, which then scrolls in the frame.
import type { Fit, Mount } from "../../src/contract.ts";

const NS = "http://www.w3.org/2000/svg";
const ALIGN = ["Min", "Mid", "Max"];

/** `fit` as SVG's own attribute, as `fitBox` writes it. */
const aspect = (fit: Fit) => `x${String(ALIGN[fit.x * 2])}Y${String(ALIGN[fit.y * 2])} ${fit.mode === "cover" ? "slice" : "meet"}`;

/** What the stand-in frame is, so a test finds it in its box. */
export const FRAME = "framed-drawing";

/**
 * A mount that draws a drawing `width` by `height` pixels at its natural size, as the sandbox frames one.
 *
 * @example
 * createPage(root, { components: { mermaid: framedDrawing(1600, 64) } });
 */
export const framedDrawing =
  (width: number, height: number): Mount =>
  (target, { fit }) => {
    const document = target.ownerDocument;
    (target as HTMLElement).style.setProperty("grid-template-rows", "minmax(0, 1fr)");
    const sizer = document.createElement("div");
    sizer.style.cssText = "display: block; position: relative; min-width: 0; min-height: 0; overflow: hidden";
    const natural = sizer.appendChild(document.createElement("div"));
    natural.style.cssText = `display: block; visibility: hidden; width: ${String(width)}px; height: ${String(height)}px`;
    const frame = sizer.appendChild(document.createElement("div"));
    frame.className = FRAME;
    frame.style.cssText = "position: absolute; inset: 0; overflow-x: auto";
    const svg = frame.appendChild(document.createElementNS(NS, "svg"));
    svg.setAttribute("viewBox", `0 0 ${String(width)} ${String(height)}`);
    svg.setAttribute("preserveAspectRatio", aspect(fit));
    svg.style.cssText = `display: block; width: 100%; height: 100%; max-width: ${String(width)}px; margin-left: ${fit.x === 0 ? "0" : "auto"}; margin-right: ${fit.x === 1 ? "0" : "auto"}`;
    if (!fit.sized) svg.style.minWidth = `${String(width)}px`;
    target.replaceChildren(sizer);
  };
