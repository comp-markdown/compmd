// The Components page, end to end: built as the site builds it, with its own configuration, in the installed Chrome.
// The pack index and npm are the test's (`page.route`): the index lists the Mermaid pack of this repository with its
// demo and picture, and npm serves that pack packed as it is published. Light and dark, desktop and phone.
import { hostStyles } from "@compmd/devtools/vite";
import { compmd } from "@compmd/vite";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { chromium, type Browser, type Frame, type Page } from "playwright-core";
import { build, preview, type InlineConfig, type PreviewServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const WEBSITE = join(import.meta.dirname, "../..");
const MERMAID = join(WEBSITE, "../compmd-packs/mermaid");
const OUT = join(import.meta.dirname, ".out");
const PORT = 4247;
const NAME = "@comp-markdown/mermaid";
const INDEX = "https://index.compmd.dev/v1/";
const NPM = "https://registry.npmjs.org/";

let site: PreviewServer;
let browser: Browser;
const { version, description } = JSON.parse(readFileSync(join(MERMAID, "package.json"), "utf8")) as { version: string; description: string };
let tarball: Buffer;

/** The sum of the sizes of the files in a gzipped tar: the unpacked size npm's metadata states. */
function unpackedSize(gzipped: Buffer): number {
  const tar = gunzipSync(gzipped);
  let total = 0;
  for (let at = 0; at + 512 <= tar.length; ) {
    if (tar[at] === 0) break;
    const size = parseInt(tar.subarray(at + 124, at + 136).toString("ascii").replace(/\0.*$/, "").trim() || "0", 8);
    if (tar[at + 156] === 0x30 || tar[at + 156] === 0) total += size;
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return total;
}

/** The index's files, by path under its root. */
function indexFiles(): Record<string, Buffer | string> {
  const entry = {
    format: 1,
    name: NAME,
    version,
    description,
    license: "MIT",
    category: "diagrams",
    components: [
      {
        name: "mermaid",
        kind: "code",
        signature: { params: [{ name: "code", type: "string", optional: false, default: null, doc: "The diagram's **Mermaid** code." }], slots: null, headings: "relative", renders: ["mermaid"], doc: "Draws a Mermaid diagram." },
      },
    ],
    readme: "# The Mermaid pack\n\nDiagrams from code.",
    demo: { path: "demo.comp.md", files: ["demo.comp.md"] },
    preview: "preview.png",
  };
  return {
    "packs.json": JSON.stringify({
      format: 1,
      packs: [
        { name: NAME, category: "diagrams", summary: description, components: ["mermaid"], preview: `packs/${NAME}/${version}/preview.png`, versions: [version] },
        { name: "@kit/notes", category: "text", summary: "Notes in the margin.", components: ["note"], versions: ["1.0.0"] },
      ],
    }),
    [`packs/${NAME}/${version}.json`]: JSON.stringify(entry),
    [`packs/${NAME}/${version}/demo.comp.md`]: readFileSync(join(MERMAID, "demo.comp.md"), "utf8"),
    [`packs/${NAME}/${version}/preview.png`]: readFileSync(join(MERMAID, "preview.png")),
  };
}

/** A page whose index and npm are the test's; `index` answers none of the index's files when false, and lists no pack when "empty". */
async function opened(path: string, options: { scheme?: "light" | "dark"; width?: number; index?: boolean | "empty" } = {}): Promise<Page> {
  const page = await browser.newPage({ colorScheme: options.scheme ?? "light", viewport: { width: options.width ?? 1200, height: 900 } });
  const files = options.index === "empty" ? { "packs.json": JSON.stringify({ format: 1, generated: "2026-12-02T00:00:00Z", packs: [] }) } : indexFiles();
  await page.route(`${INDEX}**`, async (route) => {
    const body = options.index === false ? undefined : files[route.request().url().slice(INDEX.length)];
    await route.fulfill(body === undefined ? { status: 404, headers: { "access-control-allow-origin": "*" } } : { status: 200, headers: { "access-control-allow-origin": "*" }, body });
  });
  await page.route(`${NPM}**`, async (route) => {
    const url = route.request().url();
    const headers = { "access-control-allow-origin": "*" };
    if (url.endsWith("/tarball.tgz")) return route.fulfill({ status: 200, headers, contentType: "application/octet-stream", body: tarball });
    if (!decodeURIComponent(url).endsWith(NAME)) return route.fulfill({ status: 404, headers });
    const integrity = `sha512-${createHash("sha512").update(tarball).digest("base64")}`;
    const dist = { tarball: `${NPM}${NAME}/-/tarball.tgz`, integrity, unpackedSize: unpackedSize(tarball) };
    return route.fulfill({ status: 200, headers, contentType: "application/json", body: JSON.stringify({ name: NAME, versions: { [version]: { version, dist } } }) });
  });
  await page.goto(`http://localhost:${String(PORT)}/components/${path}`);
  return page;
}

/** The frame whose content matches `selector`, once there is one. */
async function frameWith(page: Page, selector: string): Promise<Frame> {
  let found: Frame | undefined;
  await expect
    .poll(
      async () => {
        for (const frame of page.frames()) if ((await frame.locator(selector).count().catch(() => 0)) > 0) found = frame;
        return found !== undefined;
      },
      { timeout: 45_000 },
    )
    .toBe(true);
  return found as Frame;
}

beforeAll(async () => {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  execFileSync("pnpm", ["pack", "--pack-destination", OUT], { cwd: MERMAID, stdio: "pipe" });
  tarball = readFileSync(join(OUT, readdirSync(OUT).find((file) => file.endsWith(".tgz")) ?? ""));
  const config: InlineConfig = {
    configFile: false,
    root: WEBSITE,
    base: "./",
    cacheDir: join(OUT, ".vite"),
    logLevel: "warn",
    // The host styles beside the playground, as the site serves them: a demo's page looks as the site's examples do.
    plugins: [svelte(), compmd(), hostStyles("/playground/host-styles/")],
    worker: { format: "es" },
    build: { target: "es2024", outDir: join(OUT, "site"), emptyOutDir: true, rolldownOptions: { input: { components: join(WEBSITE, "components/index.html") } } },
    preview: { port: PORT, strictPort: true, cors: { origin: "*" } },
  };
  await build(config);
  site = await preview(config);
  browser = await chromium.launch({ channel: "chrome", headless: true });
}, 180_000);

afterAll(async () => {
  await browser.close();
  await site.close();
});

describe("the page's look", () => {
  it("is the site's own, the guides' shelf: its text, headings and cards are theirs, with no copy of their styles", async () => {
    const page = await opened("");
    await expect.poll(() => page.locator(".card").count(), { timeout: 10_000 }).toBe(2);
    expect(await page.locator("main.reading.shelf > .text > article.spec > h1").textContent()).toBe("Components");
    expect(await page.locator("main.reading.shelf > .text > article.spec > ul > li.card").count()).toBe(2);
    await page.close();
  });
});

describe("the list of packs", () => {
  it("groups the packs by category in the companion's order, each a card with its picture, and filters them", async () => {
    const page = await opened("");
    await expect.poll(() => page.locator(".card").count(), { timeout: 10_000 }).toBe(2);
    expect(await page.locator("article h2").allTextContents()).toEqual(["Text", "Diagrams"]);
    const card = page.locator(".card", { hasText: NAME });
    expect(await card.locator("a").getAttribute("href")).toBe(`?pack=${NAME}`);
    await expect.poll(() => card.locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await page.locator("input[type=search]").fill("diagram");
    await expect.poll(() => page.locator(".card").count()).toBe(1);
    await page.locator("input[type=search]").fill("nothing at all");
    await expect.poll(() => page.locator("text=No pack matches").count()).toBe(1);
    await page.close();
  });

  it("says when the index lists no pack yet, and how to list one, with no filter", async () => {
    const page = await opened("", { index: "empty" });
    const none = page.locator("article p", { hasText: "No pack is listed yet" });
    await expect.poll(() => none.count(), { timeout: 10_000 }).toBe(1);
    expect(await none.locator("a").getAttribute("href")).toBe("https://github.com/comp-markdown/index");
    expect(await page.locator("input[type=search]").count()).toBe(0);
    await page.close();
  });

  it("says when the index can't be read, and where it is", async () => {
    const page = await opened("", { index: false });
    const alert = page.locator("[role=alert]");
    await expect.poll(() => alert.count(), { timeout: 10_000 }).toBe(1);
    expect(await alert.textContent()).toContain("The pack index couldn't be read");
    expect(await alert.locator("a").getAttribute("href")).toBe(INDEX);
    await page.close();
  });
});

describe.each(["light", "dark"] as const)("a pack's page, %s", (scheme) => {
  it("shows its components, how to import it and its README, and draws its demo with the pack from npm", async () => {
    const page = await opened(`?pack=${NAME}`, { scheme });
    await expect.poll(() => page.locator("article > h1").textContent(), { timeout: 10_000 }).toBe(NAME);
    expect(await page.locator(".facts").textContent()).toContain(`Version ${version}`);
    expect(await page.locator("pre.import").textContent()).toContain(`- from: "${NAME}@0.${version.split(".")[1] ?? ""}"`);
    expect(await page.locator(".component table").textContent()).toContain("The diagram's Mermaid code.");
    expect(await page.locator(".component .doc").textContent()).toContain("Draws a Mermaid diagram.");
    expect(await page.locator(".readme h1").textContent()).toBe("The Mermaid pack");
    expect(await page.getByRole("link", { name: "Try it in the playground" }).getAttribute("href")).toBe(`../playground/?pack=${NAME}&version=${version}`);
    const frame = await frameWith(page, '[role="img"][aria-label="Draft, then review, then published"] svg');
    expect(await frame.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toContain(scheme);    await page.close();
  });
});

describe("on a phone", () => {
  it("the list and a pack's page fit the width", async () => {
    for (const path of ["", `?pack=${NAME}`]) {
      const page = await opened(path, { width: 390 });
      await expect.poll(() => page.locator(".card, .component").count(), { timeout: 10_000 }).toBeGreaterThan(0);
      // Wide code scrolls in its own box; the page doesn't scroll sideways.
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
      await page.close();
    }
  });
});
