import type { Page } from "playwright";
import type { BrowserCommand } from "vitest/node";

/** What each browser page and its frames logged since its last `listenToConsole`, as `type: text`. */
const logged = new WeakMap<Page, string[]>();

/**
 * Starts recording, afresh, what the test page and every frame in it log (a policy's refusal among it), which the
 * test page itself can't hear from a frame of another origin; `consoleLines` reads it.
 */
export const listenToConsole: BrowserCommand = (context) => {
  if (context.provider.name !== "playwright") throw new Error("listenToConsole needs Playwright");
  const { page } = context;
  if (!logged.has(page)) page.on("console", (message) => logged.get(page)?.push(`${message.type()}: ${message.text()}`));
  logged.set(page, []);
};

/** What the frames logged since `listenToConsole`. */
export const consoleLines: BrowserCommand = (context) => {
  if (context.provider.name !== "playwright") throw new Error("consoleLines needs Playwright");
  return [...(logged.get(context.page) ?? [])];
};
