// A pack's demo and pictures (the registry companion): what the publish check finds wrong with them.
import { rm } from "node:fs/promises";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { folder, write } from "../test/folders.ts";
import { demoOf, MAX_PREVIEW_SIZE, missingPreview, showcaseProblems } from "./showcase.ts";

let dir: string;

beforeEach(async () => {
  dir = await folder();
  await write(dir, { "demo.comp.md": "# Demo\n", "preview.png": "png", "previews/event.webp": "webp", "notes.md": "# Notes\n", "chart.gif": "gif", "big.png": "x".repeat(MAX_PREVIEW_SIZE + 1) });
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const manifest = (compmd: object) => ({ name: "@kit/charts", version: "0.1.0", compmd });
const ALL = new Set(["demo.comp.md", "preview.png", "previews/event.webp", "notes.md", "chart.gif", "big.png"]);
const EXPORTED = ["timeline", "event"];

describe("showcaseProblems", () => {
  it("finds nothing wrong with a demo and pictures that are published files of the pack", () => {
    expect(showcaseProblems(dir, manifest({ demo: "./demo.comp.md", preview: "preview.png", previews: { timeline: "preview.png", event: "previews/event.webp" } }), ALL, EXPORTED)).toEqual([]);
    expect(showcaseProblems(dir, manifest({ document: "index.comp.md" }), ALL, EXPORTED)).toEqual([]);
  });

  it("finds a path that isn't there, isn't published, or isn't a path", () => {
    expect(showcaseProblems(dir, manifest({ demo: "missing.comp.md" }), ALL, EXPORTED)).toEqual(["package.json's `compmd.demo` is missing.comp.md, which isn't there: add it, or fix the path"]);
    expect(showcaseProblems(dir, manifest({ preview: "preview.png" }), new Set(), EXPORTED)).toEqual(["package.json's `compmd.preview` is preview.png, which package.json's `files` doesn't publish"]);
    expect(showcaseProblems(dir, manifest({ demo: 3 }), ALL, EXPORTED)).toEqual(["package.json's `compmd.demo` is 3: give a path in the pack"]);
  });

  it("finds a demo that isn't a CompMD document, and a picture of another type or too large", () => {
    expect(showcaseProblems(dir, manifest({ demo: "notes.md" }), ALL, EXPORTED)).toEqual(["package.json's `compmd.demo` is notes.md: a demo is a CompMD document, `.comp.md`"]);
    expect(showcaseProblems(dir, manifest({ preview: "chart.gif" }), ALL, EXPORTED)).toEqual(["package.json's `compmd.preview` is chart.gif: a picture is a PNG, WebP or JPEG file"]);
    expect(showcaseProblems(dir, manifest({ preview: "big.png" }), ALL, EXPORTED)).toEqual(["package.json's `compmd.preview`, big.png, is larger than 200 KB: tools show none"]);
  });

  it("checks each component's picture as the pack's, and that the document exports its name", () => {
    expect(showcaseProblems(dir, manifest({ previews: { timeline: "chart.gif", event: "big.png" } }), ALL, EXPORTED)).toEqual([
      "package.json's `compmd.previews.timeline` is chart.gif: a picture is a PNG, WebP or JPEG file",
      "package.json's `compmd.previews.event`, big.png, is larger than 200 KB: tools show none",
    ]);
    expect(showcaseProblems(dir, manifest({ previews: { chart: "preview.png" } }), ALL, EXPORTED)).toEqual(["package.json's `compmd.previews` names chart, which the document doesn't export: tools show none"]);
    expect(showcaseProblems(dir, manifest({ previews: { chart: "preview.png" } }), ALL, "*")).toEqual([]);
    expect(showcaseProblems(dir, manifest({ previews: ["preview.png"] }), ALL, EXPORTED)).toEqual(["package.json's `compmd.previews` is [\"preview.png\"]: give each component's name to its picture's path"]);
  });
});

describe("missingPreview", () => {
  it("warns about a pack that names no picture, which the pack index won't list", () => {
    expect(missingPreview(manifest({ preview: "./preview.png" }))).toBeUndefined();
    expect(missingPreview(manifest({ demo: "./demo.comp.md" }))).toMatch(/names no `preview`: the pack index lists no pack without a picture/);
    expect(missingPreview({ name: "@kit/charts", version: "0.1.0", compmd: "index.comp.md" })).toBeDefined();
  });
});

describe("demoOf", () => {
  it("is the demo's path in the pack when it names a CompMD document", () => {
    expect(demoOf(manifest({ demo: "./demo.comp.md" }))).toBe("demo.comp.md");
    expect(demoOf(manifest({ demo: "notes.md" }))).toBeUndefined();
    expect(demoOf({ name: "@kit/charts", version: "0.1.0", compmd: "index.comp.md" })).toBeUndefined();
  });
});
