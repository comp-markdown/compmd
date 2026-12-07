import type { ExpandedNode, ExpandedRoot, RefusedImage } from "@compmd/render";
import { describe, expect, it } from "vitest";
import { DocumentFolder, type DocumentFileSource } from "./document-folder.ts";
import { ImageGate } from "./image-gate.ts";
import { hostFonts, hostImages, PageImages } from "./images.ts";
import { localAnswers } from "./origins.ts";

/** The host's page's base, and where the document's folder is at a past revision. */
const BASE = "https://docs.example.com/app/";
const REVISION = "https://docs.example.com/files/rev/a1/docs/";

const atRevision = (destination: string) => new URL(destination, REVISION).href;
const PNG = new Blob(["png"], { type: "image/png" });
const WOFF = new Blob(["woff"], { type: "font/woff2" });

/** A source of files that has `map.png` and `serif.woff2` at the revision, recording what it is asked for. */
function stored() {
  const asked: string[] = [];
  const files: DocumentFileSource = (url, kind) => {
    asked.push(`${kind} ${url}`);
    if (url === `${REVISION}img/map.png`) return Promise.resolve(PNG);
    if (url === `${REVISION}fonts/serif.woff2`) return Promise.resolve(WOFF);
    return Promise.resolve(undefined);
  };
  return { files, asked };
}

const gate = () => new ImageGate({ ask: () => Promise.resolve("deny"), answers: localAnswers(undefined), base: BASE });
const image = (url: string): ExpandedNode => ({ type: "paragraph", children: [{ type: "image", url, alt: "" }] });
const typeOf = (file: Blob | RefusedImage | undefined) => (file instanceof Blob ? file.type : undefined);

/** A fetch that answers every URL with an image, recording each one. */
function fetching() {
  const fetched: string[] = [];
  const fetcher = (input: RequestInfo | URL) => {
    fetched.push(input instanceof Request ? input.url : input.toString());
    return Promise.resolve(new Response(new Blob(["x"], { type: "image/png" })));
  };
  return { fetcher, fetched };
}

describe("DocumentFolder", () => {
  it("resolves a relative destination by the host's resolver, and leaves fragments, URLs and packs' files as written", () => {
    const folder = new DocumentFolder({ resolve: atRevision }, "/compmd/packs/");
    expect(folder.address("img/map.png", "image")).toBe(`${REVISION}img/map.png`);
    expect(folder.address("../README.md", "link")).toBe("https://docs.example.com/files/rev/a1/README.md");
    expect(folder.address("#tides", "link")).toBe("#tides");
    expect(folder.address("https://cdn.example.com/a.png", "image")).toBe("https://cdn.example.com/a.png");
    expect(folder.address("/compmd/packs/@acme/kit@1.0.0/star.svg", "image")).toBe("/compmd/packs/@acme/kit@1.0.0/star.svg");
  });

  it("leaves every destination as written, and gives a page no resolver, without a resolver or files", () => {
    const folder = new DocumentFolder();
    expect(folder.resolver).toBeUndefined();
    expect(folder.address("img/map.png", "image")).toBe("img/map.png");
  });

  it("asks the host for a file only by an address an image or font resolved to, of that kind", async () => {
    const { files, asked } = stored();
    const folder = new DocumentFolder({ resolve: atRevision, files });
    expect(await folder.file(`${REVISION}img/map.png`, "image")).toBeUndefined();
    folder.address("img/map.png", "image");
    folder.address("fonts/serif.woff2", "font");
    folder.address("guide.md", "link");
    expect(await folder.file(`${REVISION}img/map.png`, "image")).toBe(PNG);
    expect(await folder.file(`${REVISION}img/map.png`, "font")).toBeUndefined();
    expect(await folder.file(`${REVISION}guide.md`, "image")).toBeUndefined();
    expect(asked).toEqual([`image ${REVISION}img/map.png`]);
  });

  it("asks for files by the destination as written when the host gives files without a resolver", async () => {
    const asked: string[] = [];
    const folder = new DocumentFolder({ files: (url) => (asked.push(url), Promise.resolve(PNG)) });
    expect(folder.resolver?.("img/map.png", "image")).toBe("img/map.png");
    expect(await folder.file("img/map.png", "image")).toBe(PNG);
    expect(asked).toEqual(["img/map.png"]);
  });

  it("gives no file when the host's source fails", async () => {
    const folder = new DocumentFolder({ files: () => Promise.reject(new Error("gone")) });
    folder.address("img/map.png", "image");
    expect(await folder.file("img/map.png", "image")).toBeUndefined();
  });
});

describe("a page frame's relative images and fonts (frame mode)", () => {
  const tree = (...children: ExpandedNode[]): ExpandedRoot => ({
    type: "root",
    children,
    fonts: [{ family: "serif", fallback: "heading", files: [{ url: "fonts/serif.woff2", weight: "normal", style: "normal" }] }],
  });

  it("gives the file the host gives of an image's resolved address, and fetches nothing for it", async () => {
    const { files } = stored();
    const { fetcher, fetched } = fetching();
    const images = new PageImages(fetcher, BASE, { schemes: [] }, gate(), undefined, new DocumentFolder({ resolve: atRevision, files }));
    images.rendered(tree(image("img/map.png")));
    expect(await images.file("img/map.png")).toBe(PNG);
    expect(fetched).toEqual([]);
  });

  it("fetches an image's resolved address when the host gives no file of it", async () => {
    const { files } = stored();
    const { fetcher, fetched } = fetching();
    const images = new PageImages(fetcher, BASE, { schemes: [] }, gate(), undefined, new DocumentFolder({ resolve: atRevision, files }));
    images.rendered(tree(image("img/other.png")));
    expect(typeOf(await images.file("img/other.png"))).toBe("image/png");
    expect(fetched).toEqual([`${REVISION}img/other.png`]);
  });

  it("shows no file the host gives that isn't an image", async () => {
    const images = new PageImages(fetching().fetcher, BASE, { schemes: [] }, gate(), undefined, new DocumentFolder({ files: () => Promise.resolve(new Blob(["<p>"], { type: "text/html" })) }));
    images.rendered(tree(image("img/map.png")));
    expect(await images.file("img/map.png")).toBeUndefined();
  });

  it("gives a font's file from the host, or fetched from its resolved address on the page's origin", async () => {
    const { files } = stored();
    const { fetcher, fetched } = fetching();
    const given = new PageImages(fetcher, BASE, { schemes: [] }, gate(), undefined, new DocumentFolder({ resolve: atRevision, files }));
    given.rendered(tree());
    expect(await given.file("fonts/serif.woff2")).toBe(WOFF);
    const resolvedOnly = new PageImages(fetcher, BASE, { schemes: [] }, gate(), undefined, new DocumentFolder({ resolve: atRevision }));
    resolvedOnly.rendered(tree());
    expect(await resolvedOnly.file("fonts/serif.woff2")).toBeDefined();
    expect(fetched).toEqual([`${REVISION}fonts/serif.woff2`]);
  });

  it("fetches no font whose resolved address is on another origin", async () => {
    const { fetcher, fetched } = fetching();
    const images = new PageImages(fetcher, BASE, { schemes: [] }, gate(), undefined, new DocumentFolder({ resolve: (to) => `https://fonts.example.net/${to}` }));
    images.rendered(tree());
    expect(await images.file("fonts/serif.woff2")).toBeUndefined();
    expect(fetched).toEqual([]);
  });
});

describe("the host's page's relative images and fonts (host mode)", () => {
  it("shows an image from a blob: URL of the file the host gives of its resolved address, else from the address", async () => {
    const { files } = stored();
    const folder = new DocumentFolder({ resolve: atRevision, files });
    const source = hostImages([], undefined, gate(), undefined, folder);
    const given = folder.resolver?.("img/map.png", "image") ?? "";
    expect(await source(given)).toMatch(/^blob:/);
    const other = folder.resolver?.("img/other.png", "image") ?? "";
    expect(await source(other)).toBe(`${REVISION}img/other.png`);
  });

  it("loads a font from a blob: URL of the file the host gives, made once, else from its address", async () => {
    const { files, asked } = stored();
    const folder = new DocumentFolder({ resolve: atRevision, files });
    const source = hostFonts(undefined, folder);
    const given = folder.resolver?.("fonts/serif.woff2", "font") ?? "";
    const first = await source(given);
    expect(first).toMatch(/^blob:/);
    expect(await source(given)).toBe(first);
    expect(asked).toEqual([`font ${REVISION}fonts/serif.woff2`]);
    const other = folder.resolver?.("fonts/sans.woff2", "font") ?? "";
    expect(await source(other)).toBe(`${REVISION}fonts/sans.woff2`);
  });
});
