// A use frame's components expand through the page around it (spec §7.4, `expand`): the frame is the use's box's
// inside, so the box that shows over the window is the parent's, and the parent says when it does.
import type { ExpansionHost } from "@compmd/render";

/**
 * Passes a component's `expand` on to the parent, and tells the component that asked last what the parent answers
 * (`expanded`).
 *
 * @example
 * const expansion = new ParentExpansion((on) => parent.expand(on));
 * createRegion(target, { expansion });
 * serveParent(port, { expanded: (on) => expansion.expanded(on) });
 */
export class ParentExpansion implements ExpansionHost {
  readonly #askParent: (on: boolean) => void;
  #told: ((expanded: boolean) => void) | undefined;

  constructor(askParent: (on: boolean) => void) {
    this.#askParent = askParent;
  }

  ask(on: boolean, told: (expanded: boolean) => void): void {
    this.#told = told;
    this.#askParent(on);
  }

  forget(told: (expanded: boolean) => void): void {
    if (this.#told === told) this.#told = undefined;
  }

  /** The parent's answer: the use's box shows over the window, or is back in its place. */
  expanded(on: boolean): void {
    this.#told?.(on);
  }
}
