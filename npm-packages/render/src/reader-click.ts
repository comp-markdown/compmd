// A reader's click (spec §7.4): what a component's `open` and `expand` act on. A click in a frame gives its ancestors
// one too, and a frame's code can't make one up.

/**
 * Whether `window` has a reader's click now (its transient user activation); `false` where the browser can't say.
 *
 * @example
 * button.addEventListener("click", () => { if (hasReaderClick(window)) overlay.open(); });
 */
export function hasReaderClick(window: Window): boolean {
  return (window.navigator as { userActivation?: { isActive: boolean } }).userActivation?.isActive === true;
}
