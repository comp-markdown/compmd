// The playground's document of a pack from npm, end to end: the playground built and served as the site is, with npm in
// its configuration replaced by a local registry that serves this repository's Mermaid pack, packed as it is published
// (`playground.build.ts`). In the installed Chrome, light and dark: the pack is fetched once, checked, and its diagrams
// drawn in the page's frame.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer as createHttpServer, type Server } from "node:http";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { chromium, type Browser, type Frame, type Page } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { mermaidTarball, playgroundConfig, REGISTRY_PORT } from "./site-config.ts";

const MERMAID = join(import.meta.dirname, "../../../compmd-packs/mermaid");
const PORT = 4242;
const PLAYGROUND = `http://localhost:${String(PORT)}/`;
const NAME = "@comp-markdown/mermaid";

let registry: Server;
let playground: PreviewServer;
let browser: Browser;
/** The registry's requests, by path. */
const requests: string[] = [];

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

beforeAll(async () => {
  const tarball = mermaidTarball();
  const { version } = JSON.parse(readFileSync(join(MERMAID, "package.json"), "utf8")) as { version: string };
  const integrity = `sha512-${createHash("sha512").update(tarball).digest("base64")}`;
  registry = createHttpServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
    requests.push(path);
    // The reader's browser asks from the playground's origin: npm answers any origin.
    response.setHeader("Access-Control-Allow-Origin", "*");
    if (path === "/tarball.tgz") return response.writeHead(200, { "content-type": "application/octet-stream" }).end(tarball);
    if (path !== `/${NAME}`) return response.writeHead(404).end();
    const dist = { tarball: `http://127.0.0.1:${String(REGISTRY_PORT)}/tarball.tgz`, integrity, unpackedSize: unpackedSize(tarball) };
    response.writeHead(200, { "content-type": "application/vnd.npm.install-v1+json" });
    response.end(JSON.stringify({ name: NAME, versions: { [version]: { version, dist } } }));
  });
  await new Promise<void>((resolve) => registry.listen(REGISTRY_PORT, "127.0.0.1", resolve));
  playground = await preview(playgroundConfig("npm", PORT));
  browser = guardOutside(await chromium.launch({ channel: "chrome", headless: true }));
});

afterEach(() => {
  expect(outsideOf(browser)).toEqual([]);
});

afterAll(async () => {
  await browser.close();
  await playground.close();
  registry.closeAllConnections();
  await new Promise((resolve) => registry.close(resolve));
});

/** The frame whose content matches `selector`, once there is one. */
async function frameWith(page: Page, selector: string): Promise<Frame> {
  let found: Frame | undefined;
  await expect
    .poll(
      async () => {
        for (const frame of page.frames()) if ((await frame.locator(selector).count().catch(() => 0)) > 0) found = frame;
        return found !== undefined;
      },
      { timeout: 4_000 },
    )
    .toBe(true);
  return found as Frame;
}

const drawing = (label: string) => `[role="img"][aria-label="${label}"] svg`;

describe("the document of data from the web", () => {
  const LATEST = "https://registry.npmjs.org/@comp-markdown/mermaid/latest";

  it("shows the fallback, asks the reader in the playground's page, and with their Allow shows npm's data", async () => {
    const page = await browser.newPage();
    const asked: string[] = [];
    // npm's answer, from the test: nothing reaches the network.
    await page.route(LATEST, async (route) => {
      asked.push(route.request().url());
      await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ name: NAME, version: "9.9.9", description: "Fetched just now." }) });
    });
    await page.goto(`${PLAYGROUND}?doc=remote`);
    const frame = await frameWith(page, "text=0.1.1 (a saved copy)");
    expect(await page.locator(".diagnostics li").allTextContents()).toEqual([expect.stringContaining("F028")]);
    const question = page.locator("dialog.compmd-origin-question");
    await expect.poll(() => question.isVisible(), { timeout: 4_000 }).toBe(true);
    expect(await question.textContent()).toContain("This document wants to load data from registry.npmjs.org. Allow?");
    await question.getByRole("button", { name: "Allow", exact: true }).click();
    await expect.poll(() => frame.locator("text=9.9.9").count(), { timeout: 4_000 }).toBe(1);
    expect(await frame.locator("text=Fetched just now.").count()).toBe(1);
    await expect.poll(() => page.locator(".diagnostics li").count(), { timeout: 4_000 }).toBe(0);
    expect(asked).toEqual([LATEST]);
    // Remembered: the next visit isn't asked again, and fetches at once.
    await page.reload();
    await frameWith(page, "text=9.9.9");
    expect(await question.count()).toBe(0);
    await page.close();
  });
});

describe("a listed pack's demo, `?pack=`", () => {
  const INDEX = "https://index.compmd.dev/v1/";

  it("is read from the pack index, its pack fetched from npm, and drawn; the menu has it first", async () => {
    const page = await browser.newPage();
    const { version } = JSON.parse(readFileSync(join(MERMAID, "package.json"), "utf8")) as { version: string };
    // The index, from the test: the Mermaid pack's entry, with a demo of two diagrams, the second's code in a file the
    // demo reads. Nothing reaches the network.
    const demo = '---\nmd:\n  import:\n    - from: "@comp-markdown/mermaid@2"\n      names: [mermaid]\n  data:\n    - from: ./data/talk.yaml\n      as: talk\n---\n\n```mermaid {alt="Draft, then review, then published"}\ngraph LR\n  Draft --> Review --> Published\n```\n\n:: mermaid[The reader asks the host for a page, and the host answers] {code=(md.data.talk.code)}\n';
    const files: Record<string, string> = {
      "packs.json": JSON.stringify({ format: 1, packs: [{ name: NAME, versions: [version] }] }),
      [`packs/${NAME}/${version}.json`]: JSON.stringify({ format: 1, name: NAME, version, demo: { path: "demo.comp.md", files: ["demo.comp.md", "data/talk.yaml"] } }),
      [`packs/${NAME}/${version}/demo.comp.md`]: demo,
      [`packs/${NAME}/${version}/data/talk.yaml`]: "code: |\n  sequenceDiagram\n    Reader->>Host: a page\n    Host-->>Reader: the page\n",
    };
    const asked: string[] = [];
    await page.route(`${INDEX}**`, async (route) => {
      const path = route.request().url().slice(INDEX.length);
      asked.push(path);
      const body = files[path];
      await route.fulfill(body === undefined ? { status: 404 } : { status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body });
    });
    await page.goto(`${PLAYGROUND}?pack=${NAME}`);
    const frame = await frameWith(page, drawing("Draft, then review, then published"));
    await expect.poll(() => frame.locator(drawing("The reader asks the host for a page, and the host answers")).count(), { timeout: 4_000 }).toBe(1);
    expect(asked).toEqual(["packs.json", `packs/${NAME}/${version}.json`, `packs/${NAME}/${version}/demo.comp.md`, `packs/${NAME}/${version}/data/talk.yaml`]);
    await expect.poll(() => page.locator(".diagnostics li").count(), { timeout: 4_000 }).toBe(0);
    expect(await page.locator(".document select option").first().textContent()).toBe(`${NAME} ${version}: its demo`);
    await page.close();
  });

  it("draws the pack's components in the demo's rendered examples, each an example of its own", async () => {
    const page = await browser.newPage();
    const { version } = JSON.parse(readFileSync(join(MERMAID, "package.json"), "utf8")) as { version: string };
    const files: Record<string, string> = {
      [`packs/${NAME}/${version}.json`]: JSON.stringify({ format: 1, name: NAME, version, demo: { path: "demo.comp.md", files: ["demo.comp.md"] } }),
      [`packs/${NAME}/${version}/demo.comp.md`]: readFileSync(join(MERMAID, "demo.comp.md"), "utf8"),
    };
    await page.route(`${INDEX}**`, async (route) => {
      const body = files[route.request().url().slice(INDEX.length)];
      await route.fulfill(body === undefined ? { status: 404 } : { status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body });
    });
    await page.goto(`${PLAYGROUND}?pack=${NAME}&version=${version}`);
    const frame = await frameWith(page, `.compmd-example ${drawing("Draft, then review, then published")}`);
    // The sequence diagram too: each example's Mermaid is the document's one module, so their diagrams' ids don't collide.
    await expect.poll(() => frame.locator(`.compmd-example ${drawing("The reader asks the host for a page, and the host answers")}`).count(), { timeout: 4_000 }).toBe(1);
    // The one problem is the demo's own: its diagram with a mistake.
    await expect.poll(() => page.locator(".diagnostics li").allTextContents(), { timeout: 4_000 }).toEqual([expect.stringContaining("Mermaid couldn't read this diagram")]);
    await page.close();
  });

  it("opens from the tools' Packs tab, which lists the index's packs", async () => {
    const page = await browser.newPage();
    const listed = { name: NAME, category: "diagrams", summary: "Diagrams from text", components: ["mermaid"], versions: ["0.3.0"] };
    await page.route(`${INDEX}**`, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ format: 1, packs: [listed] }) }));
    await page.goto(PLAYGROUND);
    await page.getByRole("tab", { name: "Packs" }).click();
    const card = page.locator(".pack-card", { hasText: NAME });
    await expect.poll(() => card.count(), { timeout: 4_000 }).toBe(1);
    expect(await page.locator(".packs h2").allTextContents()).toEqual(["Diagrams"]);
    await card.getByRole("button", { name: "Open demo" }).click();
    await expect.poll(() => new URL(page.url()).search, { timeout: 4_000 }).toBe(`?pack=${NAME}`);
    await page.close();
  });

  it("that the index doesn't list opens a page saying so", async () => {
    const page = await browser.newPage();
    await page.route(`${INDEX}**`, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ format: 1, packs: [] }) }));
    await page.goto(`${PLAYGROUND}?pack=@kit/maps`);
    await frameWith(page, "text=the pack index doesn't list @kit/maps");
    await page.close();
  });
});

describe.each(["light", "dark"] as const)("the document of a pack from npm, %s", (scheme) => {
  it("fetches the pack, checks it, and draws its diagrams in the page, with no diagnostics", async () => {
    const page = await browser.newPage({ colorScheme: scheme });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${PLAYGROUND}?doc=npm`);
    const frame = await frameWith(page, drawing("An idea becomes a draft, is reviewed, then published"));    expect(await frame.locator(drawing("The steps: Idea, Draft, Review and Published")).innerHTML()).toContain("Published");
    expect(await frame.locator(drawing("The reader asks the playground for the pack; the playground asks npm, checks it, and draws")).innerHTML()).toContain("Open the document");
    expect(await frame.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe(scheme);
    // The diagnostics the page lists, once it opened again with the pack: none.
    await expect.poll(() => page.locator(".diagnostics li").count(), { timeout: 4_000 }).toBe(0);
    expect(requests).toContain(`/${NAME}`);
    expect(requests).toContain("/tarball.tgz");
    expect(errors).toEqual([]);
    await page.close();
  });
});
