// How often a pack's module is downloaded (docs/performance.md, decision 4): once per page in Chromium, whose strict
// frames keep nothing they load, and only for the frames of uses that hold its component, in every browser.

import type { HostComponent } from "@compmd/processor";
import type { ExpandedNode, ExpandedRoot } from "@compmd/render";
import { afterEach, describe, expect, it } from "vitest";
import { CHROMIUM } from "../src/chromium.ts";
import { createSandbox, type View } from "../src/index.ts";
import { frames, hits, tagged } from "./harness.ts";

const views: View[] = [];
const areas: HTMLElement[] = [];
afterEach(() => {
  for (const view of views.splice(0)) view.destroy();
  for (const area of areas.splice(0)) area.remove();
});

/** A component of a pack whose built module is `packs/built.js`, which sets the input `result` when it mounts. */
const built = (name: string): HostComponent => ({ name, language: "js", code: "", trust: { level: "strict" }, module: { pack: `@kit/${name}`, version: "1.0.0", path: "dist/index.js" } });

const use = (name: string, input: string, children: ExpandedNode[] = []): ExpandedNode => ({
  type: "componentLeaf",
  name,
  params: [{ key: "result", breakpoint: null, value: "", input }],
  fallback: [{ type: "text", value: `${name}'s fallback` }, ...children],
});

const treeOf = (children: ExpandedNode[], inputs: string[]): ExpandedRoot => ({
  type: "root",
  children,
  inputs: Object.fromEntries(inputs.map((input) => [input, { type: "string" as const, value: "" }])),
});

async function integrityOf(url: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-384", await (await fetch(url)).arrayBuffer());
  return `sha384-${btoa(String.fromCharCode(...new Uint8Array(digest)))}`;
}

/** A view of `components`, each module at a URL with its component's name and a tag of this test's. */
async function open(components: HostComponent[], integrity?: string) {
  const tag = tagged();
  const hash = integrity ?? (await integrityOf(`${frames}packs/built.js`));
  const area = document.body.appendChild(document.createElement("div"));
  areas.push(area);
  const view = createSandbox({ base: frames, page: "host", modules: ({ pack }) => ({ url: `${frames}packs/built.js?${pack}&${tag}`, integrity: hash }) }).open(area, { components });
  views.push(view);
  const drawn = new Set<string>();
  view.on("set", ({ input }) => drawn.add(input));
  return { area, view, drawn, downloads: async (name: string) => (await hits(frames, tag)).filter((hit) => hit.includes(`@kit/${name}&`)).length };
}

describe("a pack's module by its URL", () => {
  it("draws every use, downloaded once for all of them in Chromium", async () => {
    const { view, drawn, downloads } = await open([built("diagram")]);
    const inputs = ["draft", "review", "published"];
    view.render(treeOf(inputs.map((input) => use("diagram", input)), inputs));
    await expect.poll(() => [...drawn].sort(), { timeout: 10_000 }).toEqual([...inputs].sort());
    if (CHROMIUM) expect(await downloads("diagram")).toBe(1);
  });

  it("is never downloaded for a frame whose use doesn't hold its component", async () => {
    const { view, drawn, downloads } = await open([built("calendar"), built("diagram")]);
    view.render(treeOf([use("calendar", "day")], ["day"]));
    await expect.poll(() => [...drawn], { timeout: 10_000 }).toEqual(["day"]);
    await view.settled();
    expect(await downloads("diagram")).toBe(0);
  });

  it("comes once an update of the use holds its component", async () => {
    const { view, drawn, downloads } = await open([built("calendar"), built("diagram")]);
    view.render(treeOf([use("calendar", "day")], ["day"]));
    await expect.poll(() => [...drawn], { timeout: 10_000 }).toEqual(["day"]);
    view.render(treeOf([use("calendar", "day", [use("diagram", "plan")])], ["day", "plan"]));
    await expect.poll(() => downloads("diagram"), { timeout: 10_000 }).toBeGreaterThan(0);
  });

  it("runs nowhere when its file doesn't match its hash, and its use shows its fallback", async () => {
    const { area, view, drawn } = await open([built("diagram")], `sha384-${"A".repeat(64)}`);
    const failed = new Promise((resolve) => {
      view.on("error", resolve);
    });
    view.render(treeOf([use("diagram", "draft")], ["draft"]));
    expect(await failed).toMatchObject({ component: "diagram", reason: "failed" });
    await view.settled();
    expect([...drawn]).toEqual([]);
    expect(area.querySelectorAll("iframe")).toHaveLength(1);
  });
});
