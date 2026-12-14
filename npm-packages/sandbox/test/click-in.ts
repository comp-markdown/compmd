import { commands, type Locator } from "vitest/browser";

declare module "vitest/browser" {
  interface BrowserCommands {
    /** Clicks the element a locator's selector finds once its frame sees the pointer over it (`commands/click-in.ts`). */
    clickIn: (selector: string) => Promise<void>;
  }
}

/**
 * Clicks `target`, an element in a component's frame, once its frame sees the pointer over it. A test clicks in a
 * frame with this, never with the locator's own `click()` ([the Playwright guide](../../../docs/code/playwright.md),
 * *Waiting*).
 *
 * @example
 * await view.settled();
 * await clickIn(page.frameLocator(page.elementLocator(frame)).getByText("Play"));
 */
export async function clickIn(target: Locator): Promise<void> {
  await commands.clickIn(target.selector);
}
