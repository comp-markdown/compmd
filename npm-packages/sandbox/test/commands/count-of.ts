import type { BrowserCommand } from "vitest/node";

/**
 * How many elements `selector` (CSS) finds now, without waiting, in the frame `frame` finds (a Vitest locator's
 * `selector`). Run where Playwright is, since the test page can't look into a frame of another origin.
 */
export const countOf: BrowserCommand<[frame: string, selector: string]> = async (context, frame, selector) => {
  if (context.provider.name !== "playwright") throw new Error("countOf needs Playwright");
  return context.iframe.frameLocator(frame).locator(selector).count();
};
