// The facade (docs/embeds.md, decision 5): what the author wrote, the provider's name and a button, at the player's
// size. Nothing of the provider's is fetched or imitated before the reader's click: no title, thumbnail or logo.
import type { PlayerSize, Provider } from "./provider.ts";

/** The classes the facade's parts have, for a pack's tests and print styles. */
export const CLASSES = { facade: "embed-facade", label: "embed-label", provider: "embed-provider" } as const;

/** The CSS a facade of `size` takes: the player's ratio, or its height. */
const sizeCss = (size: PlayerSize): string => ("ratio" in size ? `aspect-ratio: ${size.ratio};` : `height: ${String(size.height)}px;`);

/**
 * The facade for `label`, the author's text, with `provider`'s name and its button, which calls `play` on the reader's
 * click, at `size`, its player's.
 *
 * @example
 * target.replaceChildren(facade(document, youtube, { ratio: "16 / 9" }, "Talk: CompMD in ten minutes", () => context.frame(player, youtube.allow)));
 */
export function facade(document: Document, provider: Provider, size: PlayerSize, label: string, play: () => void): HTMLElement {
  const element = document.createElement("div");
  element.className = CLASSES.facade;
  element.style.cssText = `box-sizing: border-box; width: 100%; ${sizeCss(size)} display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 0.5em; padding: 1em; text-align: center; border: 1px solid color-mix(in srgb, currentColor 20%, transparent); border-radius: 8px; background: color-mix(in srgb, currentColor 6%, transparent);`;
  const title = element.appendChild(document.createElement("p"));
  title.className = CLASSES.label;
  title.textContent = label;
  title.style.cssText = "margin: 0; font-weight: 600;";
  const name = element.appendChild(document.createElement("p"));
  name.className = CLASSES.provider;
  name.textContent = provider.name;
  name.style.cssText = "margin: 0; font-size: 0.85em; opacity: 0.75;";
  const button = element.appendChild(document.createElement("button"));
  button.type = "button";
  button.textContent = provider.action;
  button.setAttribute("aria-label", `${provider.action}: ${label}, ${provider.name}`);
  button.style.cssText = "font: inherit; color: inherit; background: none; border: 1px solid currentColor; border-radius: 6px; padding: 0.3em 1em; cursor: pointer;";
  button.addEventListener("click", play);
  return element;
}
