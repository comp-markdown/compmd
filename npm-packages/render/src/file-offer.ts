// How the reader asked for an offered file (spec §7.4, `open`), as a component or a frame's message gives it: checked,
// since either may send anything.
import type { FileOffer } from "./contract.ts";

/**
 * `how` when it is a way to offer a file, `"save"` or `"view"`; `undefined` otherwise, which leaves it to the host.
 *
 * @example
 * offerIn("view"); // "view"
 * offerIn("print"); // undefined
 */
export function offerIn(how: unknown): FileOffer | undefined {
  return how === "save" || how === "view" ? how : undefined;
}
