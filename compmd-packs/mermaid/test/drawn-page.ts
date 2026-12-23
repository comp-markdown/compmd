// What this pack's browser tests share: finding a drawing in the page's frames, and what the page did when there is none.
import { reported } from "@compmd/pack/test-page";
import type { Frame, Page } from "playwright";

/** The drawing labelled `label`. */
export const drawing = (label: string) => `[role="img"][aria-label="${label}"] svg`;

/** What the page did: its frames, its diagnostics and `log`, what it said meanwhile, since a frame that never draws says nothing else. */
export async function pageReport(page: Page, log: readonly string[]): Promise<string> {
  const frames = page.frames().map((frame) => frame.url());
  // A frame the host's page stopped says so only in the page's Console.
  const diagnostics = await page.evaluate(reported).catch(() => []);
  return `The page's ${String(frames.length)} frames: ${frames.join(", ")}. Its diagnostics: ${diagnostics.length > 0 ? diagnostics.join(" | ") : "none"}. What it logged: ${log.length > 0 ? log.join(" | ") : "nothing"}`;
}

/** The frame whose content matches `selector`, once there is one, by `deadline` (8 s from now unless given), else the page's report. */
export async function frameWith(page: Page, selector: string, log: readonly string[] = [], deadline = Date.now() + 8_000): Promise<Frame> {
  // A plain loop rather than `expect.poll`, which runs only in a test: `beforeAll` waits with it for the page's drawings.
  const start = Date.now();
  while (Date.now() < deadline) {
    // The frames alone: the page may show an example's source, which has the diagrams' code too.
    for (const frame of page.frames().filter((frame) => frame !== page.mainFrame())) if ((await frame.locator(selector).count().catch(() => 0)) > 0) return frame;
    await page.waitForTimeout(50);
  }
  throw new Error(`No frame has ${selector} after ${String(Date.now() - start)} ms. ${await pageReport(page, log)}`);
}
