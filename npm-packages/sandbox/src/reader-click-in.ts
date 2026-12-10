// A reader's click in one frame (docs/embeds.md, decision 2): the host's page counts any click on it, in any frame, for a
// moment, so a frame that asks after a click elsewhere would be granted it too. A click in a frame gives that frame the
// host page's focus, and a click on the host's own text takes it to the body (checked in Chrome and WebKit).

import { hasReaderClick } from "@compmd/render";

/**
 * Whether the reader clicked in `frame` just now: the host's page has a reader's click, and `frame` has its focus.
 *
 * @example
 * child.on("expand", ({ on }) => { if (readerClickIn(iframe)) expansion.ask(on); });
 */
export function readerClickIn(frame: HTMLIFrameElement): boolean {
  const window = frame.ownerDocument.defaultView;
  return window !== null && hasReaderClick(window) && frame.ownerDocument.activeElement === frame;
}
