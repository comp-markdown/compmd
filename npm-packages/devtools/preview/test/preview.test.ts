// The preview page in Chrome and WebKit, built as a site beforehand (`preview.setup.ts`) and served, with the language
// server's part played by the test: each document's page at its path, its events (each change in the writer's editor),
// its request, where a wiki link leads, and the project's files, which the page writes its uses' state files to. The page
// renders the text in host mode, follows an edit, scrolls to the line being edited, follows links to other documents and
// to headings, saves a use's state file in the reader's own project, and shows the CompMD Inspector behind its tab.
import { guardOutside, outsideOf } from "@compmd/browser-test";
import { clickIn } from "@compmd/pack/test-page";
import type { Request } from "@compmd/processor";
import { readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import { chromium, webkit, type Browser, type BrowserType, type Locator, type Page } from "playwright-core";
import { preview, type Plugin, type PreviewServer } from "vite";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { OUT, siteConfig } from "./site-config.ts";

const PORT = 4251;
/** The same site on another port, as the language server is when it starts again. */
const OTHER_PORT = 4252;

/** The pages listening to the events of the document the test edits. */
const listening = new Set<ServerResponse>();
const EDITED = "notes.comp.md";

/** The project's other documents, which no editor has open: their pages get their text as they start listening. */
const SAVED: Record<string, string> = {
  "index.comp.md": ["# Index", "[[Tides]] or [below](#below).", ...Array.from({ length: 30 }, (_, i) => `Line ${String(i + 1)}.`), "[Tides](log/tides.comp.md#high-water)", ...Array.from({ length: 30 }, () => "Between."), "## Below", "[Up](#index)", ...Array.from({ length: 60 }, () => "More.")].join("\n\n"),
  "log/tides.comp.md": ["# Tides", ...Array.from({ length: 60 }, (_, i) => `Tide ${String(i + 1)}.`), "## High water", "At noon.", ...Array.from({ length: 60 }, () => "Later.")].join("\n\n"),
};

const requestOf = (path: string): Request => ({ path, files: {}, now: "2026-11-26T09:00:00Z" });

/** The page of the document at `path`, as the language server gives it; `own` when the project is the reader's own. */
function documentPage(path: string, own: boolean, host: string): string {
  const routes = { events: `/events/${path}`, request: `/request/${path}`, registry: "/registry/", files: "/files/", wiki: `/wiki/${path}` };
  const given = JSON.stringify({ origin: `http://${host}/0`, own, routes });
  return readFileSync(join(OUT, "site/index.html"), "utf8")
    .replaceAll('"./', '"/')
    .replace("<head>", `<head><script>globalThis.__COMPMD__ = Object.freeze(${given});</script>`);
}

/** The project's files the page wrote, by their path under `files/`. */
const written = new Map<string, string>();

/**
 * The project's files under `files/`, as the language server serves them: those the page wrote, any other missing; a
 * `PUT` writes one.
 */
function projectFile(request: IncomingMessage, response: ServerResponse, path: string): void {
  if (request.method === "PUT") {
    let body = "";
    request.on("data", (chunk: Buffer) => (body += chunk.toString()));
    request.on("end", () => {
      written.set(path, body);
      response.writeHead(204).end();
    });
    return;
  }
  const file = written.get(path);
  if (file === undefined) response.writeHead(404).end("no such file in the project");
  else response.writeHead(200, { "content-type": "application/octet-stream" }).end(file);
}

/** The events of the document at `path`: the edited one's are the test's changes, another's its text. */
function events(request: IncomingMessage, response: ServerResponse, path: string): void {
  response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  response.write(": open\n\n");
  const text = SAVED[path];
  if (text !== undefined) {
    response.write(changeEvent(text, 1));
    return;
  }
  listening.add(response);
  request.on("close", () => listening.delete(response));
}

/** The language server's routes: `files/`, where a document's page is too, `events/`, `request/` and `wiki/`. */
const server: Plugin = {
  name: "language-server",
  // Before CompMD's own, which gives the frames' files their headers by the path they are asked at.
  enforce: "pre",
  configurePreviewServer(preview) {
    preview.middlewares.use((request, response, next) => {
      const url = new URL(request.url ?? "/", "http://localhost");
      const [, route, path] = /^\/(files|events|request|wiki)\/(.*)$/.exec(url.pathname) ?? [];
      if (route === undefined || path === undefined) {
        // The frames' files and the host styles, under the project's number, from where the build has them.
        if (url.pathname.startsWith("/0/host-styles/")) request.url = url.pathname.slice("/0".length);
        else if (url.pathname.startsWith("/0/")) request.url = `/compmd${url.pathname.slice("/0".length)}`;
        next();
      } else if (route === "events") {
        events(request, response, path);
      } else if (route === "request") {
        response.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(requestOf(path)));
      } else if (route === "wiki") {
        response.writeHead(302, { location: `/files/log/${String(url.searchParams.get("to")).toLowerCase()}.comp.md` }).end();
      } else if (path.endsWith(".md") && request.headers.accept?.includes("text/html")) {
        response.writeHead(200, { "content-type": "text/html" }).end(documentPage(path, url.searchParams.has("own"), request.headers.host ?? ""));
      } else {
        projectFile(request, response, path);
      }
    });
  },
};

/** The event of the change `text`, with `line` being edited. */
const changeEvent = (text: string, line: number): string => `event: change\ndata: ${JSON.stringify({ text, line })}\n\n`;

/** Sends each page listening the change `text`, with `line` being edited. */
function change(text: string, line: number): void {
  for (const response of listening) response.write(changeEvent(text, line));
}

let site: PreviewServer;
let otherSite: PreviewServer;

beforeAll(async () => {
  site = await preview(siteConfig(PORT, [server]));
  otherSite = await preview(siteConfig(OTHER_PORT, [server]));
});

afterAll(async () => {
  await site.close();
  await otherSite.close();
});

/**
 * A document with a use of `sketch`, whose state file is `garden-plan.excalidraw` beside it: its button says its mode
 * and whether its file is new, and on a click saves `drawn`, then says `saved` or why the save was refused.
 */
const SKETCH = [
  "```js component=sketch",
  "export default function mount(target, context) {",
  '  const button = document.createElement("button");',
  '  const show = () => { button.textContent = context.mode + (context.params.src === null ? " new" : " kept"); };',
  '  button.addEventListener("click", () => {',
  '    context.save("src", new Blob(["drawn"])).then(() => { button.textContent = "saved"; }, (error) => { button.textContent = error.message; });',
  "  });",
  "  show();",
  "  target.append(button);",
  "  return { update: show };",
  "}",
  "```",
  "",
  "```compmd component=sketch signature",
  "params:",
  "  src: {type: file, write: true, accept: [.excalidraw]}",
  "```",
  "",
  ":: sketch[Garden plan: the beds, the shed and the paths] {src=./garden-plan.excalidraw}",
  "",
].join("\n");

/** The document's text: a title, then `count` paragraphs, each a line of its own after a blank one. */
const paragraphs = (count: number) => ["# Harbour notes", ...Array.from({ length: count }, (_, i) => `Paragraph ${String(i + 1)}.`)].join("\n\n") + "\n";

describe.each([
  ["Chrome", chromium, { channel: "chrome" }],
  ["WebKit", webkit, {}],
] as [string, BrowserType, object][])("the preview in %s", (_, type, options) => {
  let browser: Browser;

  afterEach(() => {
    expect(outsideOf(browser)).toEqual([]);
  });

  beforeAll(async () => {
    browser = guardOutside(await type.launch({ headless: true, ...options }));
  });

  afterAll(async () => {
    await browser.close();
  });

  /** A new page of the preview in `colorScheme`, once it listens to the events. */
  async function opened(colorScheme: "light" | "dark" = "light"): Promise<Page> {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 }, colorScheme });
    await goTo(page, PORT);
    return page;
  }

  /** A new page of the preview of a document in the reader's own project, as the server says it in the page's head. */
  async function openedOwn(): Promise<Page> {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    await goTo(page, PORT, "?own");
    return page;
  }

  /** `page` at the edited document's page on `port`, once it listens to the events. */
  async function goTo(page: Page, port: number, query = ""): Promise<void> {
    // The page before it gone, so the one listening is this one.
    await expect.poll(() => listening.size, { timeout: 4_000 }).toBe(0);
    await page.goto(`http://localhost:${String(port)}/files/${EDITED}${query}`);
    await expect.poll(() => listening.size, { timeout: 4_000 }).toBe(1);
  }

  /** Whether `heading` is at the top of the pane the page scrolls in, within 2px for the pixels a pane rounds to. */
  const atTop = (heading: Locator) =>
    heading.evaluate((element) => {
      const pane = element.closest(".host-body") ?? document.documentElement;
      return pane.scrollTop > 0 && Math.abs(element.getBoundingClientRect().top - pane.getBoundingClientRect().top) <= 2;
    });

  /** The document's page, in the preview's own page (host mode), in its shadow root, which locators reach. */
  const shown = (page: Page) => page.locator(".host-page");

  it("renders the writer's text in its own page, in host mode, with no frame", async () => {
    const page = await opened();
    change("# Harbour notes\n\nThe tide is out.\n", 3);
    await expect.poll(() => shown(page).getByRole("heading", { name: "Harbour notes" }).count(), { timeout: 4_000 }).toBe(1);
    expect(await page.locator("iframe").count()).toBe(0);
    await page.close();
  });

  it("renders the writer's text, and follows an edit", async () => {
    const page = await opened();
    change("# Harbour notes\n\nThe tide is out.\n", 3);
    const view = shown(page);
    await expect.poll(() => view.getByRole("heading", { name: "Harbour notes" }).count(), { timeout: 4_000 }).toBe(1);
    change("# Harbour notes\n\nThe tide is in.\n", 3);
    await expect.poll(() => view.getByText("The tide is in.").count(), { timeout: 4_000 }).toBe(1);
    await page.close();
  });

  it("scrolls to the block that holds the line being edited", async () => {
    const page = await opened();
    // Paragraph n is on line 2n + 1.
    change(paragraphs(80), 141);
    const view = shown(page);
    const seventieth = view.getByText("Paragraph 70.");
    await expect.poll(() => seventieth.count(), { timeout: 4_000 }).toBe(1);
    // In the pane the page scrolls in, which the preview scrolled: the paragraph wholly in view, but for the part of a
    // pixel a pane scrolled by whole pixels leaves of a line that isn't (the host's stylesheet's are 24.8px).
    const pane = page.locator(".host-body");
    const inView = () =>
      seventieth.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const around = (element.closest(".host-body") ?? document.documentElement).getBoundingClientRect();
        return box.top >= around.top && box.bottom < around.bottom + 1;
      });
    await expect.poll(inView, { timeout: 4_000 }).toBe(true);
    expect(await pane.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await page.close();
  });

  it("follows a link to another document's heading in the same tab, and Back returns to where the reader was", async () => {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    try {
      await page.goto(`http://localhost:${String(PORT)}/files/index.comp.md`);
      const link = shown(page).getByRole("link", { name: "Tides" });
      await expect.poll(() => link.isVisible(), { timeout: 4_000 }).toBe(true);
      // In the middle of the pane, so the click scrolls nothing.
      await link.evaluate((element) => {
        element.scrollIntoView({ block: "center" });
      });
      const top = () => page.locator(".host-body").evaluate((pane) => pane.scrollTop);
      const left = await top();
      expect(left).toBeGreaterThan(0);
      await link.click();
      const heading = shown(page).getByRole("heading", { name: "High water" });
      await expect.poll(async () => (await heading.count()) === 1 && (await atTop(heading)), { timeout: 4_000 }).toBe(true);
      expect(await page.title()).toBe("tides.comp.md");
      await page.goBack();
      await expect.poll(async () => (await shown(page).getByRole("heading", { name: "Index" }).count()) === 1 && (await top()), { timeout: 4_000 }).toBe(left);
    } finally {
      await page.close();
    }
  });

  it("follows a link to a heading of the document, and a wiki link where the server says it leads", async () => {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    try {
      await page.goto(`http://localhost:${String(PORT)}/files/index.comp.md`);
      const below = shown(page).getByRole("link", { name: "below" });
      await expect.poll(() => below.isVisible(), { timeout: 4_000 }).toBe(true);
      await below.click();
      const atBelow = () => atTop(shown(page).getByRole("heading", { name: "Below" }));
      await expect.poll(atBelow, { timeout: 4_000 }).toBe(true);
      await page.goBack();
      const pane = page.locator(".host-body");
      await expect.poll(() => pane.evaluate((element) => element.scrollTop), { timeout: 4_000 }).toBe(0);
      await page.goForward();
      await expect.poll(atBelow, { timeout: 4_000 }).toBe(true);
      // The same link again, from elsewhere in the page.
      await pane.evaluate((element) => (element.scrollTop = 0));
      await below.click();
      await expect.poll(atBelow, { timeout: 4_000 }).toBe(true);
      // The document opts in to wiki links; without, `[[Tides]]` is text.
      expect(await shown(page).getByText("[[Tides]]").count()).toBe(1);
      await expect.poll(() => listening.size, { timeout: 4_000 }).toBe(0);
      await page.goto(`http://localhost:${String(PORT)}/files/${EDITED}`);
      await expect.poll(() => listening.size, { timeout: 4_000 }).toBe(1);
      change("---\nmd:\n  syntax: [wiki-links]\n---\n\nSee [[Tides|the tides]].\n", 1);
      const wiki = shown(page).getByRole("link", { name: "the tides" });
      await expect.poll(() => wiki.count(), { timeout: 4_000 }).toBe(1);
      await wiki.click();
      await expect.poll(() => shown(page).getByRole("heading", { name: "Tides" }).count(), { timeout: 4_000 }).toBe(1);
      expect(new URL(page.url()).pathname).toBe("/files/log/tides.comp.md");
    } finally {
      await page.close();
    }
  });

  it("draws a table's cells bordered, its header apart and its rows banded", async () => {
    const page = await opened();
    change("| Tide | Time |\n| ---- | ---: |\n| High | 06:12 |\n| Low | 12:30 |\n| High | 18:41 |\n", 1);
    const view = shown(page);
    const cell = view.getByRole("cell", { name: "06:12" });
    await expect.poll(() => cell.count(), { timeout: 4_000 }).toBe(1);
    const look = await view.locator("table").evaluate((table) => {
      const style = (selector: string) => getComputedStyle(table.querySelector(selector) ?? table);
      return {
        border: style("td").borderTopStyle,
        header: style("thead th").backgroundColor,
        odd: style("tbody tr:nth-child(1)").backgroundColor,
        even: style("tbody tr:nth-child(2)").backgroundColor,
        aligned: style("tbody td:nth-child(2)").textAlign,
      };
    });
    expect(look.border).toBe("solid");
    expect(new Set([look.header, look.odd, look.even]).size, "three backgrounds").toBe(3);
    expect(look.aligned, "the column's alignment stays").toBe("end");
    // To look at, beside the built site.
    await view.locator("table").screenshot({ path: join(OUT, `table-${type.name()}.png`) });
    await page.close();
  });

  it.each(["light", "dark"] as const)("draws a code block in the site's style, its code on a tint, in %s", async (scheme) => {
    const page = await opened(scheme);
    change("```ts\nconst tide = { high: 6.12, low: 12.3 };\n```\n", 1);
    const view = shown(page);
    const pre = view.locator("pre");
    await expect.poll(() => pre.count(), { timeout: 4_000 }).toBe(1);
    // Highlighted: its tokens drawn, each a span.
    await expect.poll(() => pre.locator("span").count(), { timeout: 4_000 }).toBeGreaterThan(1);
    // To look at, beside the built site.
    await view.locator(".compmd-code").screenshot({ path: join(OUT, `code-${scheme}-${type.name()}.png`) });
    const look = await pre.evaluate((element) => {
      const frame = getComputedStyle(element.parentElement ?? element);
      const page = getComputedStyle(element.closest(".host-body") ?? document.body);
      return {
        framed: frame.borderTopStyle,
        radius: frame.borderTopLeftRadius,
        tinted: getComputedStyle(element).backgroundColor !== page.backgroundColor,
        numbered: getComputedStyle(element.querySelector(".compmd-line") ?? element, "::before").content,
      };
    });
    await page.close();
    expect(look).toEqual({ framed: "solid", radius: "6px", tinted: true, numbered: "counter(line)" });
  });

  it("draws a render=both block's output, its code folded under Show code", async () => {
    const page = await opened("dark");
    change("```compmd {render=both}\nThe **tide** is out.\n```\n", 1);
    const view = shown(page);
    await expect.poll(() => view.locator(".compmd-both").count(), { timeout: 4_000 }).toBe(1);
    await view.locator(".compmd-both").screenshot({ path: join(OUT, `both-${type.name()}.png`) });
    await page.close();
  });

  it("asks the reader about a data origin, and loads the data once allowed", async () => {
    const page = await opened();
    try {
      // The origin's answer, played by the test: no network.
      await page.route("https://tides.example/today.json", (route) => route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify([{ at: "06:12" }, { at: "12:30" }, { at: "18:41" }]) }));
      change("---\nmd:\n  data:\n    - from: https://tides.example/today.json\n      as: tides\n---\n\nThere are :value[no]{of=(string(md.data.tides.size()))} tides today.\n", 1);
      const allow = page.getByRole("button", { name: "Allow", exact: true });
      await expect.poll(() => allow.isVisible(), { timeout: 4_000 }).toBe(true);
      await allow.click();
      const view = shown(page);
      await expect.poll(() => view.innerText(), { timeout: 4_000 }).toContain("There are 3 tides today.");
    } finally {
      await page.close();
    }
  });

  it("shows the page in the host style chosen, in the scheme chosen, and keeps the style on another port", async () => {
    const page = await opened();
    change("# Harbour notes\n\nThe tide is out.\n", 3);
    const view = shown(page);
    const heading = view.getByRole("heading", { name: "Harbour notes" });
    await expect.poll(() => heading.count(), { timeout: 4_000 }).toBe(1);
    // Magazine's headline is ruled off with a double line, and its paper is near black in the dark.
    const look = () =>
      heading.evaluate((element) => ({
        rule: getComputedStyle(element).borderBottomStyle,
        paper: getComputedStyle(element.closest(".host-body") ?? document.body).backgroundColor,
      }));
    const hostStyle = page.getByRole("combobox", { name: /Host style/ });
    expect(await hostStyle.inputValue()).toBe("reference");
    expect((await look()).rule).toBe("none");
    await hostStyle.selectOption("magazine");
    await expect.poll(async () => (await look()).rule, { timeout: 4_000 }).toBe("double");
    expect((await look()).paper).toBe("rgb(253, 253, 251)");
    await page.getByRole("combobox", { name: /Colour scheme/ }).selectOption("dark");
    await expect.poll(async () => (await look()).paper, { timeout: 4_000 }).toBe("rgb(18, 19, 20)");
    // The server started again, on a new port: the style chosen stays.
    await page.goto("about:blank");
    await goTo(page, OTHER_PORT);
    expect(await page.getByRole("combobox", { name: /Host style/ }).inputValue()).toBe("magazine");
    change("# Harbour notes\n\nThe tide is out.\n", 3);
    await expect.poll(() => heading.count(), { timeout: 4_000 }).toBe(1);
    await expect.poll(async () => (await look()).rule, { timeout: 4_000 }).toBe("double");
    await page.close();
  });

  it("draws a box's controls in each host style's colours", async () => {
    const page = await opened();
    change("::: box {controls}\n\nThe tide is out.\n\n::: /box\n", 3);
    const toolbar = shown(page).locator(".compmd-toolbar");
    await expect.poll(() => toolbar.count(), { timeout: 4_000 }).toBe(1);
    // In the light: each style's surface and ink for the toolbar, and the renderer's own for the unstyled page.
    const colours = {
      reference: ["rgb(251, 252, 253)", "rgb(91, 103, 118)"],
      github: ["rgb(246, 248, 250)", "rgb(89, 99, 110)"],
      docs: ["rgb(255, 255, 255)", "rgb(27, 36, 48)"],
      fancy: ["rgba(255, 255, 255, 0.8)", "rgb(124, 58, 237)"],
      terminal: ["rgb(2, 16, 8)", "rgb(61, 255, 139)"],
      magazine: ["rgb(253, 253, 251)", "rgb(20, 20, 20)"],
      sketch: ["rgb(253, 254, 254)", "rgb(43, 45, 66)"],
      unstyled: ["rgb(255, 255, 255)", "rgb(0, 0, 0)"],
    };
    const look = () => toolbar.evaluate((element) => [getComputedStyle(element).backgroundColor, getComputedStyle(element).color]);
    const hostStyle = page.getByRole("combobox", { name: /Host style/ });
    for (const [style, expected] of Object.entries(colours)) {
      await hostStyle.selectOption(style);
      await expect.poll(look, { timeout: 4_000, message: style }).toEqual(expected);
    }
    await page.close();
  });

  it("saves a use's state file beside the document after the reader's click, in the reader's own project", async () => {
    written.clear();
    const page = await openedOwn();
    try {
      change(SKETCH, 1);
      const button = shown(page).locator("iframe").contentFrame().getByRole("button");
      await expect.poll(() => button.textContent(), { timeout: 4_000 }).toBe("edit new");
      await clickIn(button);
      await expect.poll(() => button.textContent(), { timeout: 4_000 }).toBe("saved");
      expect(Object.fromEntries(written)).toEqual({ "garden-plan.excalidraw": "drawn" });
    } finally {
      await page.close();
    }
  });

  it("keeps a use in view in a project that isn't the reader's own, and writes nothing", async () => {
    written.clear();
    const page = await opened();
    try {
      change(SKETCH, 1);
      const button = shown(page).locator("iframe").contentFrame().getByRole("button");
      await expect.poll(() => button.textContent(), { timeout: 4_000 }).toBe("view new");
      await clickIn(button);
      await expect.poll(() => button.textContent(), { timeout: 4_000 }).toBe("sketch: the save to src is refused: the use is in view mode");
      expect(written.size).toBe(0);
    } finally {
      await page.close();
    }
  });

  it("shows the CompMD Inspector behind its tab, and the page again", async () => {
    const page = await opened();
    change("# Harbour notes\n", 1);
    const view = shown(page);
    await expect.poll(() => view.getByRole("heading", { name: "Harbour notes" }).count(), { timeout: 4_000 }).toBe(1);
    await page.getByRole("tab", { name: "CompMD Inspector" }).click();
    await expect.poll(() => page.getByRole("tab", { name: "Expanded tree" }).isVisible(), { timeout: 4_000 }).toBe(true);
    await page.getByRole("tab", { name: "Page" }).click();
    await expect.poll(() => page.getByRole("tab", { name: "Expanded tree" }).isVisible()).toBe(false);
    await page.close();
  });
});
