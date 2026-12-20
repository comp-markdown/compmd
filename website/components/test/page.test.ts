// The Components page, end to end: built as the site builds it, with its own configuration (`components.build.ts`), in
// the installed Chrome. The pack index and npm are the test's (`page.route`): the index lists the Mermaid pack of this
// repository with its demo and picture, and npm serves that pack packed as it is published. Light and dark, desktop and
// phone.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { chromium, type Browser, type Frame, type Page } from "playwright-core";
import { preview, type PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { componentsConfig, mermaidTarball } from "./site-config.ts";

const MERMAID = join(import.meta.dirname, "../../../compmd-packs/mermaid");
const PORT = 4247;
const COMPONENTS = `http://localhost:${String(PORT)}/components/`;
const NAME = "@comp-markdown/mermaid";
const INDEX = "https://index.compmd.dev/v1/";
const NPM = "https://registry.npmjs.org/";

let site: PreviewServer;
let browser: Browser;
const { version, description } = JSON.parse(readFileSync(join(MERMAID, "package.json"), "utf8")) as { version: string; description: string };
const tarball = mermaidTarball();
/** The range the page tells a reader to import: the major, or `0.<minor>` below 1, as a caret range reads them. */
const [major, minor] = version.split(".");
const range = major === "0" ? `0.${minor ?? ""}` : (major ?? "");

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
    demo: { path: "demo.comp.md", files: ["demo.comp.md", "files/plan.png"] },
    preview: "preview.png",
  };
  const component = (name: string, doc: string, more: Record<string, unknown> = {}) => ({ name, kind: "compmd", signature: { params: [], slots: null, headings: "relative", doc }, ...more });
  // A pack of two components with no picture, and a built-in with a picture of one of its components, its components
  // each with a category and keywords, and one meaningful only inside another.
  const notes = { format: 1, name: "@kit/notes", version: "1.0.0", category: "text", components: [component("note", "A note in the margin."), component("aside", "A remark beside the text.", { category: "margin-notes" })] };
  const core = {
    format: 1,
    name: "@compmd/core",
    version: "0.15.0",
    builtIn: true,
    components: [
      component("box", "A box around anything.", { category: "layout", keywords: ["panel"] }),
      component("tabs", "Panels a reader switches between.", { category: "layout" }),
      component("tab", "One panel.", { category: "layout", parent: "tabs" }),
      component("if", "A part shown when true.", { category: "logic" }),
    ],
    preview: "preview.png",
    previews: { box: "previews/box.png" },
  };
  // A pack of functions alone.
  const text = {
    format: 1,
    name: "@kit/text-tools",
    version: "1.0.0",
    category: "text",
    components: [],
    functions: [
      {
        name: "slug",
        signature: {
          params: [
            { name: "title", type: "string", optional: false, default: null, doc: "The **title** to make a slug of." },
            { name: "parts", type: { list: "string" }, optional: true, default: null, doc: null },
          ],
          returns: "string",
          doc: "A title as an address's last part.\n\nLower case, words joined by `-`.",
        },
      },
    ],
  };
  const picture = readFileSync(join(MERMAID, "preview.png"));
  // Core's and Mermaid's cards come from their component summaries; @kit/notes is listed as before them, so its come
  // from its entry.
  const coreSummaries = [
    { name: "box", summary: "A box around anything.", preview: "packs/@compmd/core/0.15.0/previews/box.png", category: "layout", keywords: ["panel"] },
    { name: "tabs", summary: "Panels a reader switches between.", category: "layout", parts: ["tab"] },
    { name: "if", summary: "A part shown when true.", category: "logic", also: ["unless"] },
  ];
  return {
    "packs.json": JSON.stringify({
      format: 1,
      packs: [
        { name: "@compmd/core", builtIn: true, components: ["box", "tabs", "tab", "if"], componentSummaries: coreSummaries, preview: "packs/@compmd/core/0.15.0/preview.png", versions: ["0.15.0"] },
        {
          name: NAME,
          category: "diagrams",
          summary: description,
          components: ["mermaid"],
          componentSummaries: [{ name: "mermaid", summary: "Draws a Mermaid diagram." }],
          preview: `packs/${NAME}/${version}/preview.png`,
          versions: [version],
          downloads: { week: 1250, month: 5000 },
        },
        { name: "@kit/notes", category: "text", summary: "Notes in the margin.", components: ["note", "aside"], versions: ["1.0.0"], downloads: { week: 30, month: 90 } },
        { name: "@kit/text-tools", category: "text", components: [], componentSummaries: [], functions: ["slug"], functionSummaries: [{ name: "slug", summary: "A title as an address's last part." }], versions: ["1.0.0"] },
      ],
    }),
    [`packs/${NAME}/${version}.json`]: JSON.stringify(entry),
    // The demo, with a file of its own beside it that isn't text, as a file param's PDF is: the page gives it the
    // index's copy, as nothing beside the page serves it.
    [`packs/${NAME}/${version}/demo.comp.md`]: `${readFileSync(join(MERMAID, "demo.comp.md"), "utf8")}\n![The plan](./files/plan.png)\n`,
    [`packs/${NAME}/${version}/files/plan.png`]: picture,
    [`packs/${NAME}/${version}/preview.png`]: picture,
    "packs/@kit/notes/1.0.0.json": JSON.stringify(notes),
    "packs/@kit/text-tools/1.0.0.json": JSON.stringify(text),
    "packs/@compmd/core/0.15.0.json": JSON.stringify(core),
    "packs/@compmd/core/0.15.0/preview.png": picture,
    "packs/@compmd/core/0.15.0/previews/box.png": picture,
  };
}

/**
 * A page whose index and npm are the test's; `index` answers none of the index's files when false, and lists no pack
 * when "empty"; the files `missing` names it doesn't answer.
 */
async function opened(path: string, options: { scheme?: "light" | "dark"; width?: number; index?: boolean | "empty"; missing?: string[] } = {}): Promise<Page> {
  const page = await browser.newPage({ colorScheme: options.scheme ?? "light", viewport: { width: options.width ?? 1200, height: 900 } });
  const all: Record<string, Buffer | string> = options.index === "empty" ? { "packs.json": JSON.stringify({ format: 1, generated: "2026-12-02T00:00:00Z", packs: [] }) } : indexFiles();
  const files = Object.fromEntries(Object.entries(all).filter(([path]) => !(options.missing ?? []).includes(path)));
  await page.route(`${INDEX}**`, async (route) => {
    const path = route.request().url().slice(INDEX.length);
    const body = options.index === false ? undefined : files[path];
    // A picture's type, as GitHub Pages serves the index's files by their extension.
    const headers = { "access-control-allow-origin": "*", ...(path.endsWith(".png") ? { "content-type": "image/png" } : {}) };
    await route.fulfill(body === undefined ? { status: 404, headers: { "access-control-allow-origin": "*" } } : { status: 200, headers, body });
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
  await page.goto(`${COMPONENTS}${path}`);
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
      { timeout: 4_000 },
    )
    .toBe(true);
  return found as Frame;
}

beforeAll(async () => {
  site = await preview(componentsConfig(PORT));
  browser = guardOutside(await chromium.launch({ channel: "chrome", headless: true }));
});

afterEach(() => {
  expect(outsideOf(browser)).toEqual([]);
});

afterAll(async () => {
  await browser.close();
  await site.close();
});

describe("the page's look", () => {
  it("is the site's own, the guides' shelf: its text, headings and cards are theirs, with no copy of their styles", async () => {
    const page = await opened("");
    await expect.poll(() => page.locator(".card").count(), { timeout: 4_000 }).toBe(7);
    expect(await page.locator("main.reading.shelf > .text > article.spec > h1").textContent()).toBe("Components");
    expect(await page.locator("main.reading.shelf > .text > article.spec > ul > li.card").count()).toBe(7);
    await page.close();
  });
});

describe("the list of components", () => {
  it("is a card per component, by its category, else its pack's, the known ones first, and filters them", async () => {
    const page = await opened("");
    await expect.poll(() => page.locator(".card").count(), { timeout: 4_000 }).toBe(7);
    expect(await page.locator("article h2").allTextContents()).toEqual(["Layout", "Logic", "Text", "Diagrams", "Margin notes"]);
    expect(await page.locator("#group-layout + ul .card strong").allTextContents()).toEqual(["box", "tabs"]);
    expect(await page.locator("#group-text + ul .card strong").allTextContents()).toEqual(["note", "textTools"]);
    expect(await page.locator("#group-margin-notes + ul .card strong").allTextContents()).toEqual(["aside"]);
    const card = page.locator(".card", { hasText: NAME });
    expect(await card.locator("a").getAttribute("href")).toBe(`?pack=${NAME}#component-mermaid`);
    expect(await card.textContent()).toContain("Draws a Mermaid diagram.");
    await expect.poll(() => card.locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await page.locator("input[type=search]").fill("diagram");
    await expect.poll(() => page.locator(".card").count()).toBe(1);
    await page.locator("input[type=search]").fill("panel");
    await expect.poll(() => page.locator(".card strong").allTextContents()).toEqual(["box", "tabs"]);
    await page.locator("input[type=search]").fill("nothing at all");
    await expect.poll(() => page.locator("text=No component matches").count()).toBe(1);
    await page.close();
  });

  it("shows each card's pack's weekly downloads, and sorts by them or by name in one list", async () => {
    const page = await opened("");
    await expect.poll(() => page.locator(".card").count(), { timeout: 4_000 }).toBe(7);
    expect(await page.locator(".card", { hasText: NAME }).textContent()).toContain("1,250 downloads a week");
    await page.getByLabel("Sort").selectOption("downloads");
    await expect.poll(() => page.locator("article h2").count()).toBe(0);
    expect(await page.locator(".card strong").allTextContents()).toEqual(["mermaid", "aside", "note", "box", "if", "tabs", "textTools"]);
    await page.getByLabel("Sort").selectOption("name");
    await expect.poll(() => page.locator(".card strong").allTextContents()).toEqual(["aside", "box", "if", "mermaid", "note", "tabs", "textTools"]);
    await page.close();
  });

  it("names on a card the components meaningful only inside it, which have none of their own", async () => {
    const page = await opened("");
    await expect.poll(() => page.locator(".card").count(), { timeout: 4_000 }).toBe(7);
    expect(await page.locator(".card", { hasText: "Panels a reader switches between." }).textContent()).toContain("With tab.");
    expect(await page.locator(".card", { hasText: "One panel." }).count()).toBe(0);
    await page.close();
  });

  it("names on a card the kinds of it its pack shares the card with, each linking to its pack's page, found by their names", async () => {
    const page = await opened("");
    await expect.poll(() => page.locator(".card").count(), { timeout: 4_000 }).toBe(7);
    const card = page.locator(".card", { hasText: "A part shown when true." });
    expect(await card.textContent()).toContain("Also unless.");
    expect(await card.getByRole("link", { name: "unless" }).getAttribute("href")).toBe("?pack=@compmd/core#component-unless");
    await page.locator("input[type=search]").fill("unless");
    await expect.poll(() => page.locator(".card strong").allTextContents()).toEqual(["if"]);
    await page.close();
  });

  it("gives a pack's functions one card, named by their namespace, found by a function's name, opening the page's functions", async () => {
    const page = await opened("");
    const card = page.locator(".card", { hasText: "@kit/text-tools" });
    await expect.poll(() => card.count(), { timeout: 4_000 }).toBe(1);
    expect(await card.textContent()).toContain("Functions: slug.");
    expect(await card.locator("a").getAttribute("href")).toBe("?pack=@kit/text-tools#functions");
    await page.locator("input[type=search]").fill("slug");
    await expect.poll(() => page.locator(".card strong").allTextContents()).toEqual(["textTools"]);
    await page.close();
  });

  it("shows a component's own picture, else its pack's, else its name", async () => {
    const page = await opened("");
    await expect.poll(() => page.locator(".card").count(), { timeout: 4_000 }).toBe(7);
    expect(await page.locator(".card", { hasText: "A box around anything." }).locator("img").getAttribute("src")).toBe(`${INDEX}packs/@compmd/core/0.15.0/previews/box.png`);
    expect(await page.locator(".card", { hasText: "A part shown when true." }).locator("img").getAttribute("src")).toBe(`${INDEX}packs/@compmd/core/0.15.0/preview.png`);
    expect(await page.locator(".card", { hasText: "A note in the margin." }).locator(".no-picture").textContent()).toBe("note");
    await page.close();
  });

  it("reads a pack's cards from packs.json alone when it summarises its components, with no entry read", async () => {
    const page = await opened("", { missing: ["packs/@compmd/core/0.15.0.json", `packs/${NAME}/${version}.json`] });
    await expect.poll(() => page.locator(".card").count(), { timeout: 4_000 }).toBe(7);
    expect(await page.locator("[role=status]").count()).toBe(0);
    await page.close();
  });

  it("leaves out the components of a pack whose entry can't be read, and says which", async () => {
    const page = await opened("", { missing: ["packs/@kit/notes/1.0.0.json"] });
    await expect.poll(() => page.locator(".card").count(), { timeout: 4_000 }).toBe(5);
    expect(await page.locator("[role=status]").textContent()).toContain("@kit/notes");
    await page.close();
  });

  it("says when the index lists no pack yet, and how to list one, with no filter", async () => {
    const page = await opened("", { index: "empty" });
    const none = page.locator("article p", { hasText: "No pack is listed yet" });
    await expect.poll(() => none.count(), { timeout: 4_000 }).toBe(1);
    expect(await none.locator("a").getAttribute("href")).toBe("https://github.com/comp-markdown/index");
    expect(await page.locator("input[type=search]").count()).toBe(0);
    await page.close();
  });

  it("says when the index can't be read, and where it is", async () => {
    const page = await opened("", { index: false });
    const alert = page.locator("[role=alert]");
    await expect.poll(() => alert.count(), { timeout: 4_000 }).toBe(1);
    expect(await alert.textContent()).toContain("The pack index couldn't be read");
    expect(await alert.locator("a").getAttribute("href")).toBe(INDEX);
    await page.close();
  });
});

describe.each(["light", "dark"] as const)("a pack's page, %s", (scheme) => {
  it("shows its components, how to import it and its README, and draws its demo with the pack from npm", async () => {
    const page = await opened(`?pack=${NAME}`, { scheme });
    await expect.poll(() => page.locator("article > h1").textContent(), { timeout: 4_000 }).toBe(NAME);
    expect(await page.locator(".facts").textContent()).toContain(`Version ${version}`);
    expect(await page.locator("pre.import").textContent()).toContain(`- from: "${NAME}@${range}"`);
    expect(await page.locator(".component table").textContent()).toContain("The diagram's Mermaid code.");
    expect(await page.locator(".component .doc").textContent()).toContain("Draws a Mermaid diagram.");
    expect(await page.locator(".readme h1").textContent()).toBe("The Mermaid pack");
    expect(await page.getByRole("link", { name: "Try it in the playground" }).getAttribute("href")).toBe(`../playground/?pack=${NAME}&version=${version}`);
    const frame = await frameWith(page, '[role="img"][aria-label="Draft, then review, then published"] svg');
    expect(await frame.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toContain(scheme);
    expect(await page.locator("#functions").count()).toBe(0);
    await page.close();
  });
});

describe("a pack's demo", () => {
  it("reads its own files from the index, not from beside the page, a file that isn't text among them", async () => {
    const page = await opened(`?pack=${NAME}`);
    const beside: string[] = [];
    page.on("request", (request) => {
      if (request.url().startsWith(COMPONENTS) && request.url().includes("plan.png")) beside.push(request.url());
    });
    const frame = await frameWith(page, 'img[alt="The plan"]');
    await expect.poll(() => frame.locator('img[alt="The plan"]').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0), { timeout: 4_000 }).toBe(true);
    expect(beside).toEqual([]);
    await page.close();
  });
});

describe("a pack of functions' page", () => {
  it("shows each function as it is called, with its doc and its params', and imports the functions alone", async () => {
    const page = await opened("?pack=@kit/text-tools");
    await expect.poll(() => page.locator("#functions").textContent(), { timeout: 4_000 }).toBe("Its functions");
    expect(await page.locator(".function h3").textContent()).toBe("textTools.slug(title: string, parts: list<string>?) → string");
    expect(await page.locator(".function .doc p").allTextContents()).toEqual(["A title as an address's last part.", "Lower case, words joined by -."]);
    expect(await page.locator(".function table").textContent()).toContain("The title to make a slug of.");
    expect(await page.locator("pre.import").textContent()).toBe('md:\n  import:\n    - from: "@kit/text-tools@1"\n      functions: [slug]');
    expect(await page.getByRole("heading", { name: "Its components" }).count()).toBe(0);
    await page.close();
  });
});

describe("on a phone", () => {
  it("the list and a pack's page fit the width", async () => {
    for (const path of ["", `?pack=${NAME}`]) {
      const page = await opened(path, { width: 390 });
      await expect.poll(() => page.locator(".card, .component").count(), { timeout: 4_000 }).toBeGreaterThan(0);
      // Wide code scrolls in its own box; the page doesn't scroll sideways.
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
      await page.close();
    }
  });
});
