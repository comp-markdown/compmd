import { afterEach, describe, expect, it } from "vitest";
import { resolveDestination, type DestinationKind } from "./destination.ts";
import { fontSources } from "./fonts.ts";
import { imageSources } from "./images.ts";
import { createPage } from "./page.ts";
import type { ExpandedFont, ExpandedNode, ExpandedRoot } from "./tree.ts";

const paragraph = (...children: ExpandedNode[]): ExpandedNode => ({ type: "paragraph", children });
const link = (url: string, label: string): ExpandedNode => ({ type: "link", url, children: [{ type: "text", value: label }] });
const image = (url: string, alt: string, pack = false): ExpandedNode => ({ type: "image", url, alt, ...(pack ? { pack } : {}) });

/** A base's resolver, which records what it was asked for each kind. */
function resolverOf(base: string) {
  const asked: [string, DestinationKind][] = [];
  const resolve = (destination: string, kind: DestinationKind) => {
    asked.push([destination, kind]);
    return new URL(destination, base).href;
  };
  return { resolve, asked };
}

const FONTS: ExpandedFont[] = [{ family: "serif", fallback: "body", files: [{ url: "fonts/serif.woff2", weight: "normal", style: "normal" }] }];

/** A review's document: links, images, references and raw HTML, relative and not, and a font of its own. */
const DOCUMENT: ExpandedRoot = {
  type: "root",
  fonts: FONTS,
  children: [
    paragraph(link("notes.comp.md", "Notes"), link("#tides", "Tides"), link("https://example.com/", "Out"), link("app:item/7", "Item")),
    paragraph(image("img/map.png", "Map"), image("@acme/kit@1.0.0/star.svg", "Star", true)),
    paragraph({ type: "linkReference", identifier: "guide", children: [{ type: "text", value: "Guide" }] }, { type: "imageReference", identifier: "chart", alt: "Chart" }),
    { type: "definition", identifier: "guide", url: "../guide.comp.md" },
    { type: "definition", identifier: "chart", url: "chart.svg" },
    { type: "html", value: '<a href="raw.comp.md">Raw</a> <img src="raw.png" alt="Raw image">' },
  ],
};

let roots: HTMLElement[] = [];
afterEach(() => {
  for (const root of roots) root.remove();
  roots = [];
});

/** A page of `DOCUMENT` resolving against `base`, with what it asked its image and font sources for. */
function view(base: string) {
  const root = document.body.appendChild(document.createElement("main"));
  roots.push(root);
  const images: string[] = [];
  const fonts: string[] = [];
  const resolver = resolverOf(base);
  createPage(root, {
    resolve: resolver.resolve,
    packFile: (place) => `https://packs.example/${place}`,
    ownSchemes: ["app"],
    images: (src) => {
      images.push(src);
      return Promise.resolve(src);
    },
    fonts: (src) => {
      fonts.push(src);
      return Promise.resolve(src);
    },
  }).render(DOCUMENT);
  const hrefs = [...root.querySelectorAll("a")].map((a) => a.getAttribute("href"));
  return { hrefs, images, fonts, asked: resolver.asked };
}

describe("resolveDestination", () => {
  it("resolves a relative destination, and leaves a fragment, a URL with a scheme and an empty one as written", () => {
    const resolve = (to: string) => new URL(to, "https://example.com/rev/a1/docs/notes.comp.md").href;
    expect(resolveDestination("img/map.png", "image", resolve)).toBe("https://example.com/rev/a1/docs/img/map.png");
    expect(resolveDestination("/root.png", "image", resolve)).toBe("https://example.com/root.png");
    for (const written of ["#tides", "https://example.com/x", "mailto:a@b.c", "app:item/7", ""]) expect(resolveDestination(written, "link", resolve)).toBe(written);
    expect(resolveDestination("img/map.png", "image", undefined)).toBe("img/map.png");
  });
});

describe("a page with a resolver", () => {
  it("resolves each view's links, images and fonts against its own document, as two revisions side by side", async () => {
    const before = view("https://review.example/rev/a1/docs/harbour.comp.md");
    const after = view("https://review.example/rev/b2/docs/harbour.comp.md");
    await Promise.resolve();
    for (const [revision, shown] of [
      ["a1", before],
      ["b2", after],
    ] as const) {
      const at = (path: string) => `https://review.example/rev/${revision}/${path}`;
      expect(shown.hrefs).toEqual([at("docs/notes.comp.md"), "#tides", "https://example.com/", "app:item/7", at("guide.comp.md"), at("docs/raw.comp.md")]);
      expect(shown.images).toEqual([at("docs/img/map.png"), "https://packs.example/@acme/kit@1.0.0/star.svg", at("docs/chart.svg"), at("docs/raw.png")]);
      expect(shown.fonts).toEqual([at("docs/fonts/serif.woff2")]);
    }
    // Each kind as the destination is for; a pack's file, a fragment and a URL with a scheme are never asked about.
    expect(new Set(before.asked.map(([destination, kind]) => `${kind} ${destination}`))).toEqual(
      new Set(["link notes.comp.md", "image img/map.png", "link ../guide.comp.md", "image chart.svg", "link raw.comp.md", "image raw.png", "font fonts/serif.woff2"]),
    );
  });

  it("drops raw HTML's destination when it resolves to a URL a page may not follow", () => {
    const root = document.body.appendChild(document.createElement("main"));
    roots.push(root);
    createPage(root, { resolve: () => "javascript:alert(1)" }).render({ type: "root", children: [{ type: "html", value: '<a href="raw.comp.md">Raw</a>' }, paragraph(link("notes.comp.md", "Notes"))] });
    // Raw HTML's `<a>` stays, with no `href`; the Markdown link is its text.
    expect(root.querySelector("a[href]")).toBeNull();
    expect(root.textContent).toContain("Raw");
    expect(root.textContent).toContain("Notes");
  });
});

describe("the sources a host lists", () => {
  it("lists images and fonts as the page asks for them, resolved", () => {
    const { resolve } = resolverOf("https://review.example/rev/a1/docs/harbour.comp.md");
    expect(imageSources(DOCUMENT.children, [], undefined, resolve)).toEqual([
      "https://review.example/rev/a1/docs/img/map.png",
      "https://review.example/rev/a1/guide.comp.md",
      "https://review.example/rev/a1/docs/chart.svg",
      "https://review.example/rev/a1/docs/raw.png",
    ]);
    expect(fontSources(FONTS, undefined, resolve)).toEqual(["https://review.example/rev/a1/docs/fonts/serif.woff2"]);
  });
});
