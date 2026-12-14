// Each of CompMD's own packs' picture (docs/pack-index.md, task I3): `preview.png`, the first screen of its demo in its
// test page, `compmd-pack dev`'s, in Chrome, light, 16:9, within the 200 KB the registry companion allows. Taken once
// and again when a demo changes what it shows first; its `compmd.preview` names it. A pack of several components names
// a picture for each in `compmd.previews`: what the component's first example in the demo draws.
//
//   node tools/packs/take-previews.ts             # every pack
//   node tools/packs/take-previews.ts chart card  # these
//   node tools/packs/take-previews.ts --builtins  # the built-ins', in compmd-index/builtins/, and one per component
//
// A built-in's folder in the index (`compmd-index/builtins/core`) is served as a pack is; its demo has a section per
// component, headed by the component's name, and each section's picture is `previews/<component>.png`.

import { mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { guardOutside, outsideOf } from "@compmd/browser-test";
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

/** Waits for the demo `page` shows to draw, declining what it asks of other sites. */
async function drawn(page: Page): Promise<void> {
  await page.locator(".page-frame").locator("h1, h2, p").first().waitFor();
  await page.waitForTimeout(DRAWING);
  // A demo that reads another site asks first: the picture loads nothing from one.
  const decline = page.getByRole("button", { name: "Don’t allow" }).first();
  while (await decline.isVisible()) {
    await decline.click();
    await page.waitForTimeout(500);
  }
}

/** Takes the picture of the demo `page` shows, once it has drawn, to `file`. */
async function takePicture(page: Page, file: string): Promise<void> {
  await drawn(page);
  const box = await page.locator(".page-frame").boundingBox();
  if (!box) throw new Error("the preview's page isn't showing");
  await page.screenshot({ path: file, clip: previewClip(box) });
}

/**
 * Takes a picture of each section of the demo `page` shows that `components` names by its heading, from the heading
 * down, to `previews/<component>.png` in `dir`.
 */
async function takeSections(page: Page, dir: string, components: readonly string[]): Promise<void> {
  const frame = page.locator(".page-frame");
  const left = (await frame.boundingBox())?.x ?? 0;
  mkdirSync(join(dir, "previews"), { recursive: true });
  for (const component of components) {
    const heading = frame.locator("h1", { hasText: new RegExp(`^${component}$`) }).first();
    // A section whose example draws late is drawn again meanwhile: its heading is found afresh until it holds still.
    await page.waitForTimeout(DRAWING);
    await heading.evaluate((element) => {
      element.scrollIntoView({ block: "start" });
    });
    await page.waitForTimeout(300);
    const box = await heading.boundingBox();
    if (!box) throw new Error(`the demo has no section headed ${component}`);
    await page.screenshot({ path: join(dir, "previews", `${component}.png`), clip: previewClip({ x: left, y: box.y }) });
  }
}

/** The source of each `render=both` example of a demo, in order, as the page shows them. */
export function examplesOf(demo: string): string[] {
  return [...demo.matchAll(/^(`{3,}|~{3,})compmd\b[^\n]*\brender=both\b[^\n]*\n([\s\S]*?)^\1[ \t]*$/gm)].map((found) => found[2] ?? "");
}

/** Whether `source` uses the component `name`: a directive naming it, `:name`, `:: name` or `::: name`. */
const uses = (source: string, name: string): boolean => new RegExp(`(^|[^:\\w]):{1,3} ?${name.replace(/-/g, "\\-")}(?![\\w-])`, "m").test(source);

/** For each of `components`, the index of its first example in `demo`; one no example uses is left out. */
export function firstExamples(demo: string, components: readonly string[]): [string, number][] {
  const examples = examplesOf(demo);
  return components.flatMap((component): [string, number][] => {
    const at = examples.findIndex((source) => uses(source, component));
    return at < 0 ? [] : [[component, at]];
  });
}

/**
 * Takes the picture of the `at`th example of the demo `page` shows, to `file`: from the example's top, where its code
 * is folded to one line, down through what it draws.
 */
async function takeExample(page: Page, at: number, file: string): Promise<void> {
  const frame = page.locator(".page-frame");
  const left = (await frame.boundingBox())?.x ?? 0;
  const example = frame.locator(".compmd-both").nth(at);
  await example.evaluate((element) => {
    element.scrollIntoView({ block: "start" });
  });
  await page.waitForTimeout(300);
  const box = await example.boundingBox();
  if (!box) throw new Error(`the demo has no example ${String(at + 1)}`);
  mkdirSync(dirname(file), { recursive: true });
  await page.screenshot({ path: file, clip: previewClip({ x: left, y: box.y }) });
}

/** The pictures `compmd.previews` names in the pack at `dir`: each component's name and its file's path in the pack. */
export function namedPreviews(dir: string): [string, string][] {
  const { compmd } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { compmd?: { previews?: Record<string, string> } };
  return Object.entries(compmd?.previews ?? {}).map(([component, path]) => [component, path.replace(/^\.\//, "")]);
}

/**
 * Says which requests to other sites the page of `label` made since the last report, each answered empty by
 * `guardOutside`: a picture or a timing never depends on another site, which changes from one run to the next.
 */
export function reportOutside(browser: object, label: string): void {
  for (const address of outsideOf(browser)) console.log(`${label}: answered ${address} empty`);
}

/** Whether the picture at `file` is within the companion's size, saying which it is. */
function withinSize(file: string, label: string): boolean {
  const size = statSync(file).size;
  if (size > MAX_PREVIEW_SIZE) {
    console.error(`${label} is ${String(size)} bytes, over the companion's ${String(MAX_PREVIEW_SIZE)}`);
    return false;
  }
  console.log(`${label}: ${String(size)} bytes`);
  return true;
}

/** The components a built-in's demo has a section for: its `# <name>` headings, in order. */
export function sectionsOf(demo: string): string[] {
  return [...demo.matchAll(/^# ([a-z][a-z-]*)$/gm)].map((found) => found[1] ?? "");
}

/** The built-ins' folders in the index. */
export const BUILTINS = ["core", "basics"].map((name) => join("compmd-index", "builtins", name));

/** Takes each built-in's picture and one per component; the exit code. */
async function takeBuiltIns(root: string): Promise<number> {
  const browser = guardOutside(await chromium.launch({ channel: "chrome", headless: true }));
  try {
    for (const folder of BUILTINS) {
      const dir = join(root, folder);
      const server = await servePack(await readPack(dir), { port: PORT });
      try {
        const page = await browser.newPage({ viewport: { width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT }, deviceScaleFactor: 1, colorScheme: "light" });
        await page.goto(`http://localhost:${String(PORT)}/`);
        await takePicture(page, join(dir, "preview.png"));
        await takeSections(page, dir, sectionsOf(readFileSync(join(dir, "demo.comp.md"), "utf8")));
        console.log(`${folder}: preview.png and previews/`);
        await page.close();
        reportOutside(browser, folder);
      } finally {
        await server.close();
      }
    }
  } finally {
    await browser.close();
  }
  return 0;
}

/** Takes the picture of each pack `args` names (every pack without any); the exit code. */
export async function main(args: readonly string[], root: string): Promise<number> {
  if (args.includes("--builtins")) return takeBuiltIns(root);
  const names = packsToTake(args, readPacks(root).packs.map((pack) => pack.name));
  const browser = guardOutside(await chromium.launch({ channel: "chrome", headless: true }));
  let failed = 0;
  try {
    for (const name of names) {
      const dir = join(root, PACKS, name);
      const server = await servePack(await readPack(dir), { port: PORT });
      try {
        const page = await browser.newPage({ viewport: { width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT * 2 }, deviceScaleFactor: 1, colorScheme: "light" });
        await page.goto(`http://localhost:${String(PORT)}/`);
        await takePicture(page, join(dir, "preview.png"));
        if (!withinSize(join(dir, "preview.png"), `${PACKS}/${name}/preview.png`)) failed += 1;
        const named = namedPreviews(dir);
        const examples = new Map(firstExamples(readFileSync(join(dir, "demo.comp.md"), "utf8"), named.map(([component]) => component)));
        for (const [component, path] of named) {
          const at = examples.get(component);
          if (at === undefined) {
            console.error(`${PACKS}/${name}'s demo has no example of ${component}, for ${path}`);
            failed += 1;
            continue;
          }
          await takeExample(page, at, join(dir, ...path.split("/")));
          if (!withinSize(join(dir, ...path.split("/")), `${PACKS}/${name}/${path}`)) failed += 1;
        }
        await page.close();
        reportOutside(browser, `${PACKS}/${name}`);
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
