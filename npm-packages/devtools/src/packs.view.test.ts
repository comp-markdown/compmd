// The Packs tab: a pack index's packs by category, any label, with a filter; each its picture or component names, its demo to
// open and its import to copy; the index unreachable said with its root.

import type { ListedPack } from "@compmd/registry";
import { flushSync, mount, tick, unmount } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import PacksView from "./PacksView.svelte";

const ROOT = "https://index.example/v1/";

const PACKS: ListedPack[] = [
  { name: "@acme/chart", category: "data", summary: "Charts from rows", components: ["chart", "legend"], preview: "packs/@acme/chart/1.2.0/preview.png", versions: ["1.2.0"] },
  { name: "@compmd/basics", builtIn: true, category: "layout", components: ["tabs", "tab", "foldable", "steps"], versions: ["0.15.0"] },
  { name: "@acme/odd", category: "maps", components: ["odd"], versions: ["0.3.1"] },
  { name: "@acme/loose", category: "Maps & places", components: ["loose"], versions: ["1.0.0"] },
];

const targets: HTMLElement[] = [];
const mounted: ReturnType<typeof mount>[] = [];
afterEach(() => {
  for (const component of mounted.splice(0)) void unmount(component);
  for (const target of targets.splice(0)) target.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The tab, over an index whose `packs.json` is `answer`, opening demos into `opened`; once it has read the index. */
async function packsView(answer: Response, opened: string[] = []): Promise<HTMLElement> {
  vi.stubGlobal("fetch", (url: string) => Promise.resolve(url === `${ROOT}packs.json` ? answer : new Response("", { status: 404 })));
  const target = document.body.appendChild(document.createElement("div"));
  targets.push(target);
  mounted.push(mount(PacksView, { target, props: { root: ROOT, openDemo: (name: string) => opened.push(name) } }));
  flushSync();
  await vi.waitFor(() => {
    expect(target.querySelector("[aria-live]")).toBeNull();
  });
  return target;
}

const listed = () => JSON.stringify({ packs: PACKS });
const headings = (target: HTMLElement) => [...target.querySelectorAll("h2")].map((heading) => heading.textContent);
const names = (target: HTMLElement) => [...target.querySelectorAll(".pack-card strong")].map((name) => name.textContent);

describe("the Packs tab", () => {
  it("lists the index's packs by category, the known ones first, then any other label, then one that isn't a label under Other", async () => {
    const target = await packsView(new Response(listed()));
    expect(headings(target)).toEqual(["Layout", "Data", "Maps", "Other"]);
    expect(names(target)).toEqual(["@compmd/basics", "@acme/chart", "@acme/odd", "@acme/loose"]);
    expect(target.querySelector<HTMLImageElement>(".pack-card img")?.getAttribute("src")).toBe(`${ROOT}packs/@acme/chart/1.2.0/preview.png`);
    expect(target.querySelector(".pack-card .no-picture")?.textContent).toBe("tabs · tab · foldable");
  });

  it("keeps the packs every word of the filter finds", async () => {
    const target = await packsView(new Response(listed()));
    const filter = target.querySelector<HTMLInputElement>("input[type=search]");
    if (!filter) throw new Error("no filter");
    filter.value = "legend ROWS";
    filter.dispatchEvent(new Event("input", { bubbles: true }));
    flushSync();
    expect(names(target)).toEqual(["@acme/chart"]);
    filter.value = "nothing";
    filter.dispatchEvent(new Event("input", { bubbles: true }));
    flushSync();
    expect(target.querySelector(".note")?.textContent).toBe("No pack matches “nothing”.");
  });

  it("opens a pack's demo through the host, and copies its import; a built-in pack has neither", async () => {
    const opened: string[] = [];
    const copied = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const target = await packsView(new Response(listed()), opened);
    const chart = [...target.querySelectorAll<HTMLElement>(".pack-card")].find((card) => card.querySelector("strong")?.textContent === "@acme/chart");
    const button = (label: string) => [...(chart?.querySelectorAll<HTMLButtonElement>("button") ?? [])].find((b) => b.textContent === label);
    button("Open demo")?.click();
    expect(opened).toEqual(["@acme/chart"]);
    button("Copy import")?.click();
    await tick();
    expect(copied).toHaveBeenCalledWith('md:\n  import:\n    - from: "@acme/chart@1"\n      names: [chart, legend]');
    await vi.waitFor(() => {
      expect(button("Copied")).toBeDefined();
    });
    const basics = target.querySelector(".pack-card");
    expect(basics?.querySelector("strong")?.textContent).toBe("@compmd/basics");
    expect(basics?.querySelectorAll("button")).toHaveLength(0);
  });

  it("says when the index can't be read, with its root", async () => {
    const target = await packsView(new Response("", { status: 503, statusText: "Service Unavailable" }));
    expect(target.querySelector("[role=alert]")?.textContent).toBe(
      `The pack index couldn't be read (${ROOT}packs.json: 503 Service Unavailable). Its files are at ${ROOT}.`,
    );
  });
});
