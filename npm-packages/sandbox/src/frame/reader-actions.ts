// A reader's actions in a frame (docs/component-state.md, decision 5): the browser's own clicks, touches and key
// presses, which code can't make, each told to the frame's parent, which confirms it with its own window.

/** The events a reader's action starts with; a held key's repeats aren't new actions. */
const ACTIONS = ["pointerdown", "touchstart", "keydown"] as const;

/**
 * Calls `acted` on each of the reader's actions in `document`, captured, so a component that stops an event's
 * propagation still has it counted.
 *
 * @example
 * followReaderActions(document, () => parent.acted());
 */
export function followReaderActions(document: Document, acted: () => void): void {
  const listener = (event: Event) => {
    if (event.isTrusted && !(event instanceof KeyboardEvent && event.repeat)) acted();
  };
  for (const type of ACTIONS) document.addEventListener(type, listener, { capture: true, passive: true });
}
