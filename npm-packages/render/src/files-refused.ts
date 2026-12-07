// A use whose file the reader hasn't allowed the origin of (spec §7.4, §15): its fallback shows with a button that
// asks to allow the origin, as a refused image's alt text does (docs/files-in-the-sandbox.md, decision 3).
import { hostOf } from "./origin-host.ts";

/**
 * The button beside a use's fallback whose file of `origin` was refused: "Show files from example.org", which calls
 * `allow` with the origin.
 *
 * @example
 * box.append(filesRefusedButton(document, "https://example.org", (origin) => gate.allow(origin)));
 */
export function filesRefusedButton(document: Document, origin: string, allow: (origin: string) => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "compmd-files-allow";
  button.textContent = `Show files from ${hostOf(origin)}`;
  button.addEventListener("click", () => {
    allow(origin);
  });
  return button;
}
