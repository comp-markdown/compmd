// Each of CompMD's own packs' picture (docs/pack-index.md, task I3): `preview.png`, the first screen of its demo in its
// test page, `compmd-pack dev`'s, in Chrome, light, 16:9, within the 200 KB the registry companion allows. Taken once
// and again when a demo changes what it shows first; its `compmd.preview` names it.
//
//   node tools/packs/take-previews.ts             # every pack
//   node tools/packs/take-previews.ts chart card  # these

import { statSync } from "node:fs";
import { join } from "node:path";
import { MAX_PREVIEW_SIZE, readPack, servePack } from "@compmd/pack";
import { chromium, type Page } from "playwright-core";
import { PACKS, readPacks } from "./versions.ts";

/** The picture's size in pixels: 16:9, about as wide as a reader's column. */
export const PREVIEW_WIDTH = 960;
export const PREVIEW_HEIGHT = 540;
/** The test page's port while the pictures are taken. */
const PORT = 4250;
/** How long a demo's uses get to draw once its first heading shows: their frames load, and their modules draw. */
const DRAWING = 3_000;

/** The packs `asked` names, every pack without any; an unknown name throws. */
export function packsToTake(asked: readonly string[], all: readonly string[]): string[] {
  const unknown = asked.filter((name) => !all.includes(name));
  if (unknown.length > 0) throw new Error(`no pack ${unknown.join(", ")} in ${PACKS}/`);
  return asked.length > 0 ? [...asked] : [...all];
}

/** The page's part the picture shows: from the top of the preview's page, its width, 16:9. */
export function previewClip(page: { x: number; y: number }): { x: number; y: number; width: number; height: number } {
  return { x: page.x, y: page.y, width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT };
}

/** Takes the picture of the demo `page` shows, once it has drawn, to `file`. */
async function takePicture(page: Page, file: string): Promise<void> {
  const frame = page.locator(".page-frame");
  await frame.locator("h1, h2, p").first().waitFor();
  await page.waitForTimeout(DRAWING);
  // A demo that reads another site asks first: the picture loads nothing from one.
  const decline = page.getByRole("button", { name: "Don’t allow" }).first();
  while (await decline.isVisible()) {
    await decline.click();
    await page.waitForTimeout(500);
  }
  const box = await frame.boundingBox();
  if (!box) throw new Error("the preview's page isn't showing");
  await page.screenshot({ path: file, clip: previewClip(box) });
}

/** Takes the picture of each pack `args` names (every pack without any); the exit code. */
export async function main(args: readonly string[], root: string): Promise<number> {
  const names = packsToTake(args, readPacks(root).packs.map((pack) => pack.name));
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  let failed = 0;
  try {
    for (const name of names) {
      const dir = join(root, PACKS, name);
      const server = await servePack(await readPack(dir), { port: PORT });
      try {
        const page = await browser.newPage({ viewport: { width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT * 2 }, deviceScaleFactor: 1, colorScheme: "light" });
        await page.goto(`http://localhost:${String(PORT)}/`);
        const file = join(dir, "preview.png");
        await takePicture(page, file);
        const size = statSync(file).size;
        if (size > MAX_PREVIEW_SIZE) {
          console.error(`${PACKS}/${name}/preview.png is ${String(size)} bytes, over the companion's ${String(MAX_PREVIEW_SIZE)}`);
          failed += 1;
        } else {
          console.log(`${PACKS}/${name}/preview.png: ${String(size)} bytes`);
        }
        await page.close();
      } finally {
        await server.close();
      }
    }
  } finally {
    await browser.close();
  }
  return failed === 0 ? 0 : 1;
}

if (import.meta.main) process.exitCode = await main(process.argv.slice(2), join(import.meta.dirname, "../.."));
