// The Components tab draws the examples of an imported component under it, as the renderer draws an example: its
// source, then what it draws.
import { componentsOf, initSync, type Request } from "@compmd/processor";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import ComponentsView from "./ComponentsView.svelte";
import { viewOf } from "./views.ts";

beforeAll(() => {
  initSync({ module: readFileSync(createRequire(import.meta.url).resolve("@compmd/processor/compmd_wasm_bg.wasm")) });
});

const mounted: ReturnType<typeof mount>[] = [];

afterEach(() => {
  for (const component of mounted.splice(0)) void unmount(component);
  document.body.replaceChildren();
});

const KIT = "---\nmd:\n  export:\n    names: [tip]\n---\n\n```compmd component=tip\nexamples:\n  - \":: tip[Bring a coat]\"\n---\n**Tip:** {{md.fallback}}\n```\n";
const POST = "---\nmd:\n  import:\n    - from: ./kit.comp.md\n      names: [tip]\n---\n\n:: tip[Go early]\n";
const request: Request = { path: "a.comp.md", files: { "a.comp.md": POST, "kit.comp.md": KIT }, now: "2026-11-29T09:00:00Z" };

describe("the Components tab", () => {
  it("draws an imported component's examples under it", () => {
    const view = viewOf({ request, view: "components" });
    if (view.view !== "components" || !("examples" in view)) throw new Error(JSON.stringify(view));
    const target = document.body.appendChild(document.createElement("div"));
    mounted.push(mount(ComponentsView, { target, props: { components: view.components, examples: view.examples } }));
    flushSync();
    const examples = target.querySelector(".component-examples");
    expect(target.querySelector("tr.examples summary")?.textContent).toBe("Its example");
    expect(examples?.textContent).toContain(":: tip[Bring a coat]");
    expect(examples?.querySelector("strong")?.textContent).toBe("Tip:");
  });

  it("draws nothing for a component without examples", () => {
    const target = document.body.appendChild(document.createElement("div"));
    mounted.push(mount(ComponentsView, { target, props: { components: componentsOf({ ...request, files: { "a.comp.md": ":: box[x]\n" } }) } }));
    flushSync();
    expect(target.querySelector("tr.examples")).toBeNull();
  });
});
