// What every view draws with: elements styled through the CSSOM, which a strict frame allows, and icons. Muted text is
// the host's theme's (`--compmd-text-muted`), with the spec's default where the host sets none.
import type { Condition } from "../forecast.ts";
import { dataUrlOf, iconOf } from "../icons.ts";

/** The theme's muted text colour. */
export const MUTED = "color: var(--compmd-text-muted, color-mix(in srgb, currentColor 65%, transparent));";

/** An element of `document` with its styles set through the CSSOM, and its text. */
export function element<K extends keyof HTMLElementTagNameMap>(document: Document, name: K, css: string, text?: string): HTMLElementTagNameMap[K] {
  const made = document.createElement(name);
  made.style.cssText = css;
  if (text !== undefined) made.textContent = text;
  return made;
}

/** An icon `size` wide and high: the text beside it says what a reader needs, so a screen reader skips it. */
export function iconElement(document: Document, svg: string, size: string): HTMLImageElement {
  const icon = element(document, "img", `width: ${size}; height: ${size}; flex: none;`);
  icon.src = dataUrlOf(svg);
  icon.alt = "";
  return icon;
}

/** The icon of a condition, by day or by night. */
export const weatherIcon = (document: Document, condition: Condition | undefined, size: string, night = false): HTMLImageElement => iconElement(document, iconOf(condition, night), size);

/** A `<time>` for `datetime`, its text `text`. */
export function timeElement(document: Document, datetime: string, text: string, css = ""): HTMLTimeElement {
  const time = element(document, "time", css, text);
  time.dateTime = datetime;
  return time;
}
