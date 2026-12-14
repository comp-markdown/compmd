import type { BrowserCommand } from "vitest/node";

/** How long the element may take to be there, in milliseconds. */
const TIMEOUT = 5_000;

/**
 * The attribute `name` of the element `selector` (CSS) finds in the frame `frame` finds (a Vitest locator's
 * `selector`), once it is there; `null` when it has none. Run where Playwright is, since the test page can't look into
 * a frame of another origin.
 */
export const attributeOf: BrowserCommand<[frame: string, selector: string, name: string]> = async (context, frame, selector, name) => {
  if (context.provider.name !== "playwright") throw new Error("attributeOf needs Playwright");
  return context.iframe.frameLocator(frame).locator(selector).getAttribute(name, { timeout: TIMEOUT });
};
