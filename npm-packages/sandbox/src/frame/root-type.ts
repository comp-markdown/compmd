import type { TypeStyle } from "@compmd/render";

/**
 * Gives a use frame's document the use's box's type in the page (spec §7.4), so what the component draws inherits it as
 * it would there, and its `context.type` is the box's. On the body too: a host's stylesheet, which the frame links,
 * styles the body's type for a page of its own, and the box's type is what the use has in this one.
 *
 * @example
 * applyType(document, { family: "serif", size: 16, weight: "400", style: "normal", color: "rgb(0, 0, 0)", lineHeight: "normal", letterSpacing: "normal" });
 */
export function applyType(document: Document, style: TypeStyle): void {
  const type = {
    fontFamily: style.family,
    fontSize: `${String(style.size)}px`,
    fontWeight: style.weight,
    fontStyle: style.style,
    color: style.color,
    lineHeight: style.lineHeight,
    letterSpacing: style.letterSpacing,
  };
  Object.assign(document.documentElement.style, type);
  Object.assign(document.body.style, type);
}
