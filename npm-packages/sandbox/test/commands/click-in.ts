import type { BrowserCommand } from "vitest/node";

/** How long the pointer is moved before the click gives up, in milliseconds. */
const POINTER_TIMEOUT = 5_000;

/**
 * Clicks the element `selector` finds (a Vitest locator's `selector`) once the frame it is in sees the pointer over it:
 * `@compmd/pack/test-page`'s `clickIn`, which the sandbox's tests can't import (`@compmd/pack` depends on this
 * package), run where Playwright is, since the test page can't look into a frame of another origin. Chrome routes a
 * click into a frame's process by where it last presented the frame, so a click just after the frame moved or got its
 * place lands on the page under it; a click once the element itself is hovered goes where the pointer did.
 */
export const clickIn: BrowserCommand<[selector: string]> = async (context, selector) => {
  if (context.provider.name !== "playwright") throw new Error("clickIn needs Playwright");
  const target = context.iframe.locator(selector);
  const deadline = Date.now() + POINTER_TIMEOUT;
  for (;;) {
    await target.hover({ timeout: POINTER_TIMEOUT });
    if (await target.evaluate((element) => element.matches(":hover"))) break;
    if (Date.now() >= deadline) throw new Error(`clickIn: the frame never saw the pointer over ${selector}, so a click wouldn't reach it. Is something over it?`);
  }
  await target.click({ timeout: POINTER_TIMEOUT });
};
