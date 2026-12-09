// @vitest-environment happy-dom
// What a part renders where (docs/running-components-in-the-sandbox.md, decisions 1 and 4, Q2): a component of the
// part's level runs there, one of a lower level gets a frame of its own, one of a higher level shows its fallback.
import { createRegion, nodesMountOf, type ExpandedComponent, type ExpandedInput, type Mount, type NodesContext } from "@compmd/render";
import { describe, expect, it } from "vitest";
import { MountSet } from "./mount-set.ts";
import { codeFor, Mounts, type FramedUse, type Here } from "./mounts.ts";
import type { ComponentCode } from "./protocol/messages.ts";

const strict: ComponentCode = { name: "chart", level: "strict", binding: "plain", code: "export default () => {}" };
const permissive: ComponentCode = { name: "map", level: "permissive", binding: "plain", code: "export default () => {}" };
const trusted: ComponentCode = { name: "stars", level: "trusted" };

describe("codeFor: what a frame of a level is sent", () => {
  it("a strict frame gets the code of strict components only, and the rest by name and level", () => {
    expect(codeFor([strict, permissive, trusted], "strict")).toEqual([strict, { name: "map", level: "permissive" }, { name: "stars", level: "trusted" }]);
  });

  it("keeps an example's number on a component it sends without code (spec §7.8)", () => {
    expect(codeFor([{ ...trusted, example: 2 }], "strict")).toEqual([{ name: "stars", level: "trusted", example: 2 }]);
  });

  it("a permissive frame gets its own and its strict children's code, never trusted code", () => {
    expect(codeFor([strict, permissive, trusted], "permissive")).toEqual([strict, permissive, { name: "stars", level: "trusted" }]);
  });

  it("a permissive frame gets only its own pack's permissive code: another pack's comes by name (S2)", () => {
    const maps = { ...permissive, pack: "@acme/maps" };
    const charts: ComponentCode = { name: "chart3d", level: "permissive", pack: "@acme/charts", binding: "plain", code: "export default () => {}" };
    expect(codeFor([strict, maps, charts], "permissive", "@acme/maps")).toEqual([strict, maps, { name: "chart3d", level: "permissive", pack: "@acme/charts" }]);
  });
});

/**
 * Mounts rendering `here`, with `inline` running in place. Each frame it makes is a stand-in that records what it is
 * sent, as `<use> <what>`, and keeps the listener for its failure, to call as a frame that stops answering would.
 */
function setup(here: Here, inline: Record<string, Mount> = {}) {
  const framed: string[] = [];
  const sent: string[] = [];
  const reports: [string, string, string][] = [];
  const failures = new Map<string, (message: string, reason: "threw" | "failed") => void>();
  const mounts = new Mounts({
    here,
    inline: MountSet.of(inline),
    frame: (_target: Element, node: ExpandedComponent, _inputs: Readonly<Record<string, ExpandedInput>>, component: ComponentCode): FramedUse => {
      framed.push(`${node.name} in a ${component.level} frame`);
      return {
        code: (code) => sent.push(`${node.name} code ${code.map(({ name }) => name).join()}`),
        theme: (tokens) => sent.push(`${node.name} theme ${Object.keys(tokens).join()}`),
        styles: (urls) => sent.push(`${node.name} styles ${urls.join()}`),
        scheme: (scheme) => sent.push(`${node.name} scheme ${scheme}`),
        restyle: () => sent.push(`${node.name} restyle`),
        update: () => sent.push(`${node.name} update`),
        expanded: (on) => sent.push(`${node.name} expanded ${String(on)}`),
        failed: (listener) => failures.set(node.name, listener),
        settled: () => Promise.resolve(),
      };
    },
    report: (component, reason, message) => reports.push([component, reason, message]),
  });
  return { mounts, framed, sent, reports, failures };
}

/** Renders a leaf use of `name` with `mounts`, as a page does, in a new element, and gives the element. */
function use(mounts: Mounts, name: string): HTMLElement {
  const target = document.body.appendChild(document.createElement("div"));
  const node: ExpandedComponent = { type: "componentLeaf", name, params: [], fallback: [{ type: "text", value: `${name}'s fallback` }] };
  createRegion(target, { components: mounts.mounts }).render([node], { inputs: {} });
  return target;
}

describe("Mounts: where each use runs", () => {
  it("runs a component of the part's level in place, with the mount it is given", () => {
    const chart: Mount = (target) => {
      target.textContent = "chart, here";
    };
    const { mounts, framed } = setup("strict", { chart });
    mounts.set([strict]);
    expect(use(mounts, "chart").textContent).toBe("chart, here");
    expect(framed).toEqual([]);
  });

  it("frames a component of a lower level where it is used: the host's page frames strict and permissive uses", () => {
    const { mounts, framed } = setup("host");
    mounts.set([strict, permissive, trusted]);
    use(mounts, "chart");
    use(mounts, "map");
    expect(framed).toEqual(["chart in a strict frame", "map in a permissive frame"]);
  });

  it("frames a strict use in a permissive part", () => {
    const { mounts, framed } = setup("permissive");
    mounts.set([strict]);
    use(mounts, "chart");
    expect(framed).toEqual(["chart in a strict frame"]);
  });

  it("shows the fallback of a use above the part's level, and says why (not-here)", () => {
    const { mounts, reports } = setup("strict");
    mounts.set([permissive, trusted]);
    expect(use(mounts, "map").textContent).toBe("map's fallback");
    expect(use(mounts, "stars").textContent).toBe("stars's fallback");
    expect(reports).toEqual([
      ["map", "not-here", "`map` is permissive and can't be in a strict frame: only the host's page holds permissive frames"],
      ["stars", "not-here", "`stars` is trusted and can't be in a strict frame: only the host's page runs trusted code"],
    ]);
  });

  it("shows the fallback of a trusted use in a permissive frame: only the host's page runs trusted code", () => {
    const { mounts, reports } = setup("permissive");
    mounts.set([trusted]);
    use(mounts, "stars");
    expect(reports).toEqual([["stars", "not-here", "`stars` is trusted and can't be in a permissive frame: only the host's page runs trusted code"]]);
  });

  it("shows the fallback of another permissive pack's use in a permissive frame, which got it without code (S2)", () => {
    const { mounts, reports, framed } = setup("permissive");
    mounts.set([{ name: "chart3d", level: "permissive", pack: "@acme/charts" }]);
    expect(use(mounts, "chart3d").textContent).toBe("chart3d's fallback");
    expect(framed).toEqual([]);
    expect(reports).toEqual([
      ["chart3d", "not-here", "`chart3d` is permissive and can't be in a permissive frame: a permissive frame runs only its own pack's code, and only the host's page holds permissive frames"],
    ]);
  });

  it("shows the fallback of a component the host implements of a strict pack, in the host's page or a strict frame (decision 11)", () => {
    const header: ComponentCode = { name: "item-header", level: "strict", pack: "@acme/app" };
    const why = "`item-header` is implemented by the host and its pack is strict: the host's own code runs only at the trusted level, in its page";
    for (const here of ["host", "strict"] as const) {
      const { mounts, reports, framed } = setup(here, { "item-header": () => undefined });
      mounts.set([header]);
      expect(use(mounts, "item-header").textContent).toBe("item-header's fallback");
      expect(framed).toEqual([]);
      expect(reports).toEqual([["item-header", "not-here", why]]);
    }
  });

  it("has no mount for a component of the part's level it wasn't given: the renderer shows it as missing", () => {
    const { mounts } = setup("host", {});
    mounts.set([trusted]);
    expect(mounts.mounts.stars).toBeUndefined();
  });

  it("is the same object as the components change, since a page reads it at each mount", () => {
    const { mounts } = setup("host");
    const before = mounts.mounts;
    mounts.set([strict]);
    mounts.set([permissive]);
    expect(mounts.mounts).toBe(before);
    expect(Object.keys(mounts.mounts)).toEqual(["map"]);
  });

  it("keeps an example's components apart, by its number (spec §7.8)", () => {
    const chart: Mount = (target) => {
      target.textContent = "the document's chart";
    };
    const { mounts, framed } = setup("strict", { chart });
    mounts.set([strict, { ...strict, example: 1 }]);
    expect(use(mounts, "chart").textContent).toBe("the document's chart");
    expect(mounts.examples[1]?.chart, "the example's chart isn't the document's: none is given here").toBeUndefined();
    mounts.set([{ ...permissive, example: 1 }]);
    expect(framed).toEqual([]);
    expect(Object.keys(mounts.mounts)).toEqual([]);
    expect(Object.keys(mounts.examples[1] ?? {})).toEqual(["map"]);
  });
});

describe("Mounts: its frames", () => {
  it("gives every frame the new code, the page's theme and the host's stylesheets", () => {
    const { mounts, sent } = setup("host");
    mounts.set([strict, permissive]);
    use(mounts, "chart");
    mounts.set([strict, permissive, trusted]);
    mounts.theme({ "--compmd-accent": "teal" });
    mounts.styles(["/docs.css"]);
    expect(sent).toEqual(["chart code chart,map,stars", "chart theme --compmd-accent", "chart styles /docs.css"]);
  });

  it("gives a frame made after the theme was set the theme at once", () => {
    const { mounts, sent } = setup("host");
    mounts.set([strict]);
    mounts.theme({ "--compmd-accent": "teal" });
    use(mounts, "chart");
    expect(sent).toEqual(["chart theme --compmd-accent"]);
  });

  it("gives every frame the page's colour scheme, those made later too", () => {
    const { mounts, sent } = setup("host");
    mounts.set([strict, permissive]);
    use(mounts, "chart");
    mounts.scheme("dark");
    use(mounts, "map");
    expect(sent).toEqual(["chart scheme dark", "map scheme dark"]);
  });

  it("shows a use's fallback when its frame fails, and says why: it threw (stopped answering), or failed (never loaded)", () => {
    const { mounts, reports, failures } = setup("host");
    mounts.set([strict, permissive]);
    const chart = use(mounts, "chart");
    failures.get("chart")?.("its frame stopped answering", "threw");
    expect(chart.textContent).toBe("chart's fallback");
    const map = use(mounts, "map");
    failures.get("map")?.("its frame didn't load its runtime", "failed");
    expect(map.textContent).toBe("map's fallback");
    expect(reports).toEqual([
      ["chart", "threw", "its frame stopped answering"],
      ["map", "failed", "its frame didn't load its runtime"],
    ]);
  });

  it("tells a frame its use's box is over the window, or back, without sending its part again (spec §7.4)", () => {
    const { mounts, sent } = setup("host");
    mounts.set([strict]);
    const node: ExpandedComponent = { type: "componentLeaf", name: "chart", params: [], fallback: [] };
    const asked: boolean[] = [];
    const context = { node, inputs: {}, fallback: { text: "", element: document.createElement("p") }, expand: (on: boolean) => asked.push(on), expanded: false } as unknown as NodesContext;
    const mounted = nodesMountOf(mounts.mounts.chart)?.(document.createElement("div"), context);
    mounted?.update?.(node, {}, { ...context, expanded: true });
    mounted?.update?.(node, {}, { ...context, expanded: true });
    mounted?.update?.(node, {}, { ...context, expanded: false });
    expect(sent).toEqual(["chart expanded true", "chart update", "chart expanded false"]);
  });

  it("gives a frame its use's own expand, which the frame's component asks by", () => {
    const expands: ((on: boolean) => void)[] = [];
    const mounts = new Mounts({
      here: "host",
      inline: MountSet.of({}),
      frame: (_target, _node, _inputs, _component, _fallback, expand) => {
        expands.push(expand);
        return { code: () => undefined, theme: () => undefined, styles: () => undefined, scheme: () => undefined, restyle: () => undefined, expanded: () => undefined, failed: () => undefined, settled: () => Promise.resolve() };
      },
      report: () => undefined,
    });
    mounts.set([strict]);
    const asked: boolean[] = [];
    const node: ExpandedComponent = { type: "componentLeaf", name: "chart", params: [], fallback: [] };
    const context = { node, inputs: {}, fallback: { text: "", element: document.createElement("p") }, expand: (on: boolean) => asked.push(on), expanded: false } as unknown as NodesContext;
    nodesMountOf(mounts.mounts.chart)?.(document.createElement("div"), context);
    expands[0]?.(true);
    expect(asked).toEqual([true]);
  });
});
