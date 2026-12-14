// A document's relative images, links and fonts' files as the view's host resolves them (`open`'s `resolve`), and the
// files it gives itself (`files`), in both page modes, in Chrome and WebKit. The document here sits in `/test/fixtures/`
// for the resolver, not where the test page is, and the host gives the files under `stored/` itself: nothing serves
// them.

import type { HostComponent } from "@compmd/processor";
import type { ExpandedNode, ExpandedRoot } from "@compmd/render";
import { afterEach, describe, expect, it } from "vitest";
import { page } from "vitest/browser";
import { createSandbox, type DocumentFileSource, type View, type ViewEvents } from "../src/index.ts";
import { clickIn } from "./click-in.ts";
import { frames, leaf, probeCode } from "./harness.ts";

const views: View[] = [];
const areas: HTMLElement[] = [];
afterEach(() => {
  for (const view of views.splice(0)) view.destroy();
  for (const area of areas.splice(0)) area.remove();
});

/** Where the document is, for its relative destinations. */
const FOLDER = new URL("/test/fixtures/", location.href).href;
const resolve = (destination: string) => new URL(destination, FOLDER).href;

/** The font the fixtures serve, which `stored/` gives again: its bytes, fetched once. */
const FONT = "packs/@acme/look@1.0.0/fonts/main.woff2";
const PIN = new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4" fill="crimson"/></svg>'], { type: "image/svg+xml" });

/** The host's own files, under `stored/`, by their resolved address, recording what it is asked for. */
async function stored() {
  const font = new Blob([await (await fetch(resolve(FONT))).blob()], { type: "font/woff2" });
  const asked: string[] = [];
  const files: DocumentFileSource = (url, kind) => {
    asked.push(`${kind} ${url.slice(FOLDER.length)}`);
    if (url === resolve("stored/pin.svg")) return Promise.resolve(PIN);
    if (url === resolve("stored/main.woff2")) return Promise.resolve(font);
    return Promise.resolve(undefined);
  };
  return { files, asked };
}

/** What a page shows of its images: each loaded one's alt text and whether it is a `blob:` URL, and the alt texts left. */
const shown = (root: ParentNode) => ({
  images: [...root.querySelectorAll("img")].filter((image) => image.complete && image.naturalWidth > 0).map((image) => ({ alt: image.alt, blob: image.src.startsWith("blob:") })),
  alt: [...root.querySelectorAll(".compmd-image-alt")].map((alt) => alt.textContent),
});

/** A strict component in the page's frame that reports its images once two have loaded, and whether the font has. */
const looking: HostComponent = {
  name: "probe",
  language: "js",
  code: probeCode(`async () => {
    const shown = ${shown.toString()};
    const fontLoaded = () => [...document.fonts].some((face) => face.status === "loaded");
    for (let tries = 0; tries < 150 && (shown(document).images.length < 2 || !fontLoaded()); tries++) await new Promise((done) => setTimeout(done, 20));
    return { ...shown(document), font: fontLoaded() };
  }`),
  trust: { level: "strict" },
};

const image = (url: string, alt: string): ExpandedNode => ({ type: "image", url, alt });
const link = (url: string, text: string): ExpandedNode => ({ type: "link", url, title: null, children: [{ type: "text", value: text }] });

/** A document with a relative image the fixtures serve, one the host gives, a relative link, and a font the host gives. */
const tree = (...more: ExpandedNode[]): ExpandedRoot => ({
  type: "root",
  children: [
    { type: "paragraph", children: [image("square.svg", "Served"), image("stored/pin.svg", "Given"), link("guide.comp.md", "Guide")] },
    // A face loads only once something is set in it.
    { type: "componentContainer", name: "box", params: [{ key: "font-family", breakpoint: null, value: "serif" }], children: [{ type: "paragraph", children: [{ type: "text", value: "The harbour at dusk." }] }, ...more], slots: [] },
  ],
  inputs: { result: { type: "string", value: "" } },
  fonts: [{ family: "serif", fallback: "heading", files: [{ url: "stored/main.woff2", weight: "normal", style: "normal" }] }],
});

async function open(mode: "frame" | "host") {
  const area = document.body.appendChild(document.createElement("div"));
  area.style.height = "300px";
  areas.push(area);
  const { files, asked } = await stored();
  const view = createSandbox({ base: frames, page: mode }).open(area, { components: [looking], resolve, files });
  views.push(view);
  const values: unknown[] = [];
  const links: ViewEvents["link"][] = [];
  view.on("set", ({ value }) => values.push(JSON.parse(value as string)));
  view.on("link", (event) => links.push(event));
  return { area, view, values, links, asked };
}

describe("a document's relative destinations, resolved by its view's host", () => {
  it("shows its images and loads its font from the resolved addresses or the host's files, and sends a link resolved (frame mode)", async () => {
    const { area, view, values, links, asked } = await open("frame");
    view.render(tree(leaf("probe")));
    await expect.poll(() => values.length, { timeout: 10_000 }).toBeGreaterThan(0);
    expect(values[0]).toEqual({
      images: [
        { alt: "Served", blob: true },
        { alt: "Given", blob: true },
      ],
      alt: [],
      font: true,
    });
    expect(asked).toEqual(expect.arrayContaining(["image stored/pin.svg", "font stored/main.woff2"]));
    const frame = page.frameLocator(page.elementLocator(area.querySelector("iframe")!));
    await view.settled();
    await clickIn(frame.getByText("Guide"));
    await expect.poll(() => links, { timeout: 5000 }).toEqual([{ url: resolve("guide.comp.md") }]);
  });

  it("shows its images and loads its font from the resolved addresses or the host's files, and links to the resolved address (host mode)", async () => {
    const { area, view, asked } = await open("host");
    view.render(tree());
    await expect.poll(() => shown(area).images, { timeout: 10_000 }).toEqual([
      { alt: "Served", blob: false },
      { alt: "Given", blob: true },
    ]);
    expect(area.querySelector("img")?.getAttribute("src")).toBe(resolve("square.svg"));
    expect(area.querySelector("a")?.getAttribute("href")).toBe(resolve("guide.comp.md"));
    await expect.poll(() => [...document.fonts].some((face) => face.family.replace(/"/g, "").endsWith("-serif") && face.status === "loaded"), { timeout: 10_000 }).toBe(true);
    expect(asked).toEqual(expect.arrayContaining(["image stored/pin.svg", "font stored/main.woff2"]));
  });
});
