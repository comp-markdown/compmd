// How fast each of CompMD's own packs' test pages settles (`compmd-pack dev`'s, in host mode), in Chrome and WebKit: a
// reload, its code compiled, timed from the view's open (its first, empty settle) to its last settle, when every use has
// drawn and nothing moves (`data-compmd-settled`). Each page settles within 500 ms. A demo too heavy for that is a
// stress page: timed against a limit of its own, and a smaller page of the pack's stands in for it under the budget.
// Timings depend on the machine, so this runs alone, never beside other tests, and is not part of `ci`.
//
//   cargo make pack-settle-times             # every pack
//   cargo make pack-settle-times chart card  # these

import { existsSync } from "node:fs";
import { join } from "node:path";
import { guardOutside } from "@compmd/browser-test";
import { DEMO, readPack, servePack } from "@compmd/pack";
import { chromium, webkit, type BrowserType, type LaunchOptions, type Page } from "playwright-core";
import { packsToTake, reportOutside } from "./take-previews.ts";
import { PACKS, readPacks } from "./versions.ts";

/** How long a page may take to settle, from the view's open. */
export const BUDGET_MS = 500;

/** A page timed: a document in a pack's folder, and how long it may take to settle. */
export interface TimedPage {
  readonly pack: string;
  readonly document: string;
  readonly limitMs: number;
}

/**
 * Demos too heavy for the budget, each timed against a limit of its own, and the smaller page that stands in for it
 * under the budget. Mermaid's draws nine diagrams, each its own frame loading Mermaid's whole bundle; chart's fifteen
 * charts, each its own frame (CMD-648).
 */
export const STRESS_PAGES: Readonly<Record<string, { readonly limitMs: number; readonly instead: string }>> = {
  chart: { limitMs: 1_000, instead: "test/three-charts.comp.md" },
  mermaid: { limitMs: 1_500, instead: "test/two-diagrams.comp.md" },
};

/** The pages of `pack` to time: its demo under the budget, or, for a stress page, the demo and its stand-in. */
export function pagesOf(pack: string): TimedPage[] {
  const stress = STRESS_PAGES[pack];
  if (!stress) return [{ pack, document: DEMO, limitMs: BUDGET_MS }];
  return [
    { pack, document: stress.instead, limitMs: BUDGET_MS },
    { pack, document: DEMO, limitMs: stress.limitMs },
  ];
}

/** A change of whether the page is settled, and when, in ms from the page's start. */
export type SettledChange = readonly [settled: boolean, at: number];

/**
 * How long the page took to settle: from its first settle, the view opened empty, to its last, once the document has
 * drawn. `undefined` when it never settled, or isn't settled at the end.
 */
export function settleTime(changes: readonly SettledChange[]): number | undefined {
  const first = changes.find(([settled]) => settled);
  const last = changes.at(-1);
  if (!first || !last?.[0]) return undefined;
  return last[1] - first[1];
}

/**
 * Records each change of `data-compmd-settled` on any element, in the document or a shadow root, as it happens, in
 * `globalThis.settles`: runs in the page before its own scripts. Text, since this file is type-checked for Node.
 */
const RECORD_SETTLES = `{
  const changes = [];
  globalThis.settles = changes;
  let settled = false;
  const roots = [document];
  const check = () => {
    const now = roots.some((root) => root.querySelector("[data-compmd-settled]") !== null);
    if (now !== settled) changes.push([now, performance.now()]);
    settled = now;
  };
  const observe = (root) => {
    new MutationObserver(check).observe(root, { attributes: true, attributeFilter: ["data-compmd-settled"], subtree: true, childList: true });
  };
  observe(document);
  const attachShadow = Element.prototype.attachShadow;
  Element.prototype.attachShadow = function (init) {
    const root = attachShadow.call(this, init);
    roots.push(root);
    observe(root);
    return root;
  };
}`;

/** How long the page is left settled before it counts as done: a later change would show within it. */
const HOLD_MS = 2_000;
/** How long a page gets to settle at all. */
const DEADLINE_MS = 30_000;

/** The changes of the page's settled state once it has held settled for `HOLD_MS`, or by the deadline. */
async function settles(page: Page): Promise<SettledChange[]> {
  const deadline = Date.now() + DEADLINE_MS;
  for (;;) {
    const { changes, now } = await page.evaluate(() => ({ changes: (globalThis as unknown as { settles: SettledChange[] }).settles, now: performance.now() }));
    const last = changes.at(-1);
    if ((last?.[0] === true && now - last[1] >= HOLD_MS) || Date.now() > deadline) return changes;
    await page.waitForTimeout(100);
  }
}

const BROWSERS: [string, BrowserType, LaunchOptions][] = [
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
];

/** The test page's port while the pages are timed. */
const PORT = 4260;

/** One timing's line: the page, the browser, the time and its limit, and whether it is within it. */
export function report(page: TimedPage, browser: string, ms: number | undefined): { line: string; within: boolean } {
  const within = ms !== undefined && ms <= page.limitMs;
  const time = ms === undefined ? "never settled" : `${String(Math.round(ms))} ms`;
  const limit = page.limitMs === BUDGET_MS ? `budget ${String(BUDGET_MS)} ms` : `stress page, limit ${String(page.limitMs)} ms`;
  return { line: `${within ? "ok  " : "OVER"}  ${page.pack}/${page.document}  ${browser}  ${time}  (${limit})`, within };
}

/** Times each page of the packs `args` names (every pack with a demo without any); the exit code. */
export async function main(args: readonly string[], root: string): Promise<number> {
  const names = packsToTake(
    args,
    readPacks(root)
      .packs.map((pack) => pack.name)
      .filter((name) => existsSync(join(root, PACKS, name, DEMO))),
  );
  let over = 0;
  // Each line again at the end, together, since the test pages' servers log between them.
  const lines: string[] = [];
  for (const [browserName, type, options] of BROWSERS) {
    const browser = guardOutside(await type.launch({ headless: true, ...options }));
    try {
      for (const timed of names.flatMap(pagesOf)) {
        const server = await servePack(await readPack(join(root, PACKS, timed.pack)), { port: PORT, document: timed.document });
        const page = await browser.newPage();
        try {
          await page.addInitScript({ content: RECORD_SETTLES });
          await page.goto(`http://localhost:${String(PORT)}/`);
          // The first load compiles the page's code; the reload is what a reader's next visit is.
          await settles(page);
          await page.reload();
          const { line, within } = report(timed, browserName, settleTime(await settles(page)));
          console.log(line);
          lines.push(line);
          if (!within) over += 1;
        } finally {
          await page.close();
          await server.close();
          reportOutside(browser, `${timed.pack}/${timed.document} in ${browserName}`);
        }
      }
    } finally {
      await browser.close();
    }
  }
  console.log(`\n${lines.join("\n")}\n${over === 0 ? "Every page settles within its limit." : `${String(over)} over their limit.`}`);
  return over === 0 ? 0 : 1;
}

if (import.meta.main) process.exitCode = await main(process.argv.slice(2), join(import.meta.dirname, "../.."));
