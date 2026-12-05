// The host runtime (docs/running-components-in-the-sandbox.md, decisions 1, 4, 5, 7, T4, T9, Q2): a document's uses
// in the host's page, trusted inline and every other one in a frame of its level, with its code compiled in the
// document's compile frame.

import type { HostComponent } from "@compmd/processor";
import type { ExpandedCode, ExpandedComponent, Mount } from "@compmd/render";
import { afterEach, describe, expect, it } from "vitest";
import type { CompiledModule, CompiledCache } from "../src/compiled-cache.ts";
import type { Caller, HostApi, HostClient } from "../src/host-api.ts";
import { HostRuntime, type HostEvents } from "../src/host/runtime.ts";
import { LOAD_MS } from "../src/protocol/parent-end.ts";
import { allowed, frames, leaf, missing, probeCode, refused } from "./harness.ts";

const runtimes: HostRuntime[] = [];
const areas: HTMLElement[] = [];
afterEach(() => {
  for (const runtime of runtimes.splice(0)) runtime.destroy();
  for (const area of areas.splice(0)) area.remove();
});

/** A runtime whose events go to `events`, and a place on the page for its uses. */
function setup(options: Partial<ConstructorParameters<typeof HostRuntime>[0]> = {}) {
  const sets: [string, unknown][] = [];
  const errors: [string, string, string][] = [];
  const waiting = new Map<string, (value: unknown) => void>();
  const events: HostEvents = {
    set: (input, value) => {
      sets.push([input, value]);
      waiting.get(input)?.(JSON.parse(value as string));
    },
    link: () => undefined,
    error: (component, reason, message) => {
      errors.push([component, reason, message]);
      waiting.get(`error:${component}`)?.([reason, message]);
    },
  };
  // No compiled code kept between tests, but in the test of keeping it: each test compiles what it sets.
  const runtime = new HostRuntime({ base: frames, timeout: 1500, compiled: null, ...options }, events);
  runtimes.push(runtime);
  const area = document.body.appendChild(document.createElement("div"));
  areas.push(area);
  /** Resolves with the JSON a component sets `input` to, or with an error's reason and message for `error:name`. */
  const next = (key: string) => new Promise((resolve) => waiting.set(key, resolve));
  return { runtime, area, sets, errors, next };
}

/** A leaf use whose `result` param is bound to the input `input`. */
const use = (name: string, input = name): ExpandedComponent => ({ ...leaf(name), params: [{ key: "result", breakpoint: null, value: "", input }] });

const plain = (name: string, trust: HostComponent["trust"], body: string): HostComponent => ({ name, language: "js", code: probeCode(body), trust });

describe("the host runtime", () => {
  it("mounts trusted components inline, and frames the others at their levels, with their code compiled", async () => {
    const stars: Mount = (target, { set }) => {
      target.textContent = "★★★★☆";
      set("result", JSON.stringify({ here: "host" }));
    };
    const { runtime, area, next } = setup({ trusted: { stars } });
    await runtime.set([
      { name: "stars", language: "js", code: "", trust: { level: "trusted" } },
      {
        name: "chart",
        language: "jsx",
        code: `import { useEffect } from "react";
export default function Chart({ compmd }) {
  useEffect(() => { compmd.set("result", JSON.stringify({ origin: self.origin, react: true })); }, []);
  return <svg role="img" aria-label="chart" />;
}`,
        trust: { level: "strict" },
      },
      plain("map", { level: "permissive", network: [allowed.slice(0, -1)], host: false }, `async () => ({ origin: self.origin, reached: await fetch(${JSON.stringify(allowed)} + "attempt?host-test").then(() => true, () => false) })`),
    ]);
    const inputs = { stars: { type: "string", value: "" }, chart: { type: "string", value: "" }, map: { type: "string", value: "" } };
    const results = Promise.all([next("stars"), next("chart"), next("map")]);
    for (const name of ["stars", "chart", "map"]) runtime.mountUse(area.appendChild(document.createElement("div")), use(name), inputs);
    expect(await results).toEqual([{ here: "host" }, { origin: "null", react: true }, { origin: "null", reached: true }]);
    expect(area.querySelectorAll("iframe")).toHaveLength(2);
    expect(area.textContent).toContain("★★★★☆");
  });

  it("frames a code block a code renderer renders with its `alt` and code as the fallback (spec §7.7)", async () => {
    const { runtime, area, next } = setup();
    await runtime.set([plain("diagram", { level: "strict" }, "async (target, { params, fallback }) => ({ code: params.code, text: fallback.text, element: fallback.element.textContent })")]);
    const block: ExpandedCode = {
      type: "code",
      lang: "mermaid",
      meta: null,
      value: "graph LR; A --> B",
      alt: "A, then B",
      component: { name: "diagram", params: [{ key: "code", breakpoint: null, value: "graph LR; A --> B" }, { key: "result", breakpoint: null, value: "", input: "diagram" }] },
    };
    const result = next("diagram");
    runtime.mountUse(area, block, { diagram: { type: "string", value: "" } });
    expect(await result).toEqual({ code: "graph LR; A --> B", text: "A, then B", element: "graph LR; A --> B" });
  });

  it("gives `host` to trusted components and permissive frames of packs given it, alike, and sends them its events (spec §7.4)", async () => {
    // A trusted component written as the permissive one is: it calls the host, then sets what each event brings.
    const stars: Mount = (target, { host, set }) => {
      const client = host as HostClient | undefined;
      if (!client) {
        set("result", JSON.stringify("none"));
        return;
      }
      client.on("changed", (data) => {
        set("result", JSON.stringify(data));
      });
      void client.call("rating", "p-1").then((rating) => {
        set("result", JSON.stringify(rating));
      });
    };
    const { runtime, area, sets, next } = setup({ trusted: { stars }, host: { rating: (product) => ({ product, stars: 4 }) } });
    const body = `async (target, { host, set }) => {
      if (host === undefined) return "none";
      host.on("changed", (data) => set("result", JSON.stringify(data)));
      return await host.call("rating", "p-1");
    }`;
    await runtime.set([
      { name: "stars", language: "js", code: "", trust: { level: "trusted" } },
      plain("summary", { level: "permissive", network: [], host: true }, body),
      plain("map", { level: "permissive", network: [], host: false }, body),
      plain("chart", { level: "strict" }, body),
    ]);
    const names = ["stars", "summary", "map", "chart"];
    const inputs = Object.fromEntries(names.map((name) => [name, { type: "string", value: "" }]));
    const results = Promise.all(names.map((name) => next(name)));
    for (const name of names) runtime.mountUse(area.appendChild(document.createElement("div")), use(name), inputs);
    expect(await results).toEqual([{ product: "p-1", stars: 4 }, { product: "p-1", stars: 4 }, "none", "none"]);

    const heard = Promise.all([next("stars"), next("summary")]);
    runtime.emit("changed", { product: "p-1", stars: 5 });
    expect(await heard).toEqual([{ product: "p-1", stars: 5 }, { product: "p-1", stars: 5 }]);
    // Those without `host` heard nothing: each set its input once.
    expect(sets.filter(([input]) => input === "map" || input === "chart")).toHaveLength(2);
  });

  it("gives each caller its own `host` when the host gives a function: the component, pack, version and use the runtime knows, whatever the frame claims", async () => {
    const callers: Caller[] = [];
    const host = (caller: Caller): HostApi => {
      callers.push(caller);
      return { whoami: (claimed) => ({ claimed, component: caller.component, pack: caller.pack ?? null, version: caller.version ?? null, level: caller.level }) };
    };
    const stars: Mount = (target, { host: client, set }) => {
      void (client as HostClient).call("whoami", "@kit/a").then((answer) => {
        set("result", JSON.stringify(answer));
      });
    };
    const { runtime, area, next } = setup({ trusted: { stars }, host });
    // Each permissive component claims to be `@kit/a`'s: the host hears its own pack from the runtime.
    const body = `async (target, { host }) => await host.call("whoami", "@kit/a")`;
    await runtime.set([
      { name: "stars", language: "js", code: "", trust: { level: "trusted" }, pack: "@kit/stars", module: { pack: "@kit/stars", version: "1.2.0", path: "stars.js" } },
      { ...plain("summary", { level: "permissive", network: [], host: true }, body), pack: "@kit/a" },
      { ...plain("totals", { level: "permissive", network: [], host: true }, body), pack: "@kit/b" },
    ]);
    const names = ["stars", "summary", "totals"];
    const inputs = Object.fromEntries(names.map((name) => [name, { type: "string", value: "" }]));
    const results = Promise.all(names.map((name) => next(name)));
    const boxes = names.map((name) => {
      const box = area.appendChild(document.createElement("div"));
      runtime.mountUse(box, use(name), inputs);
      return box;
    });
    expect(await results).toEqual([
      { claimed: "@kit/a", component: "stars", pack: "@kit/stars", version: "1.2.0", level: "trusted" },
      { claimed: "@kit/a", component: "summary", pack: "@kit/a", version: null, level: "permissive" },
      { claimed: "@kit/a", component: "totals", pack: "@kit/b", version: null, level: "permissive" },
    ]);
    // Each caller's element is its use's box, in the host's page, for the host to highlight.
    for (const [i, name] of names.entries()) {
      const caller = callers.find((each) => each.component === name);
      expect(caller && boxes[i]?.contains(caller.element), name).toBe(true);
    }
  });

  it("sends the host's events to each trusted use's own `host`, when the host gives a function", async () => {
    const heard: unknown[] = [];
    const stars: Mount = (target, { host: client, set }) => {
      (client as HostClient).on("changed", (data) => {
        heard.push(data);
        set("result", JSON.stringify(data));
      });
    };
    const { runtime, area, next } = setup({ trusted: { stars }, host: (caller: Caller): HostApi => ({ name: () => caller.component }) });
    await runtime.set([{ name: "stars", language: "js", code: "", trust: { level: "trusted" } }]);
    runtime.mountUse(area.appendChild(document.createElement("div")), use("stars"), { stars: { type: "string", value: "" } });
    const result = next("stars");
    runtime.emit("changed", 5);
    expect(await result).toBe(5);
    expect(heard).toEqual([5]);
  });

  it("shows the fallback of a permissive or trusted use inside a strict container, and says why (Q2)", async () => {
    const { runtime, area, next } = setup({ trusted: { stars: () => undefined } });
    await runtime.set([
      { name: "tabs", language: "js", code: "export default function mount(target, { slots }) { for (const item of slots.default) target.append(item.element); }", trust: { level: "strict" } },
      plain("map", { level: "permissive", network: [], host: false }, "async () => 'ran'"),
      { name: "stars", language: "js", code: "", trust: { level: "trusted" } },
    ]);
    const tabs: ExpandedComponent = { type: "componentContainer", name: "tabs", params: [], children: [use("map"), use("stars")] };
    const reasons = Promise.all([next("error:map"), next("error:stars")]);
    runtime.mountUse(area, tabs, {});
    expect(await reasons).toEqual([
      ["not-here", "`map` is permissive and can't be in a strict frame: only the host's page holds permissive frames"],
      ["not-here", "`stars` is trusted and can't be in a strict frame: only the host's page runs trusted code"],
    ]);
  });

  it("highlights a code block in a framed use's slot with the host's highlighter, which the frame asks through the host's page", async () => {
    const asked: string[] = [];
    const red = { light: "#ff0000", dark: "#ff0000" };
    const { runtime, area, next } = setup({
      highlight: (code, language) => {
        asked.push(`${language}:${code}`);
        return language === "ts" ? [[{ text: "let", color: red }, { text: " a = 1;" }]] : undefined;
      },
    });
    const body = `async (target, { slots }) => {
      for (const item of slots.default) target.append(item.element);
      for (let tries = 0; tries < 200 && !target.querySelector(".compmd-line > span"); tries++) await new Promise((done) => setTimeout(done, 20));
      const token = target.querySelector(".compmd-line > span");
      return { text: target.querySelector("pre code")?.textContent, token: token?.textContent, color: token && getComputedStyle(token).color };
    }`;
    await runtime.set([plain("tabs", { level: "strict" }, body)]);
    const tabs: ExpandedComponent = {
      type: "componentContainer",
      name: "tabs",
      params: [{ key: "result", breakpoint: null, value: "", input: "tabs" }],
      children: [{ type: "code", lang: "ts", meta: null, value: "let a = 1;" }],
    };
    const result = next("tabs");
    runtime.mountUse(area, tabs, { tabs: { type: "string", value: "" } });
    expect(await result).toEqual({ text: "let a = 1;", token: "let", color: "rgb(255, 0, 0)" });
    expect(asked).toEqual(["ts:let a = 1;"]);
  });

  it("keeps a frame that couldn't load while the page's thread was busy: the time counts against no frame", async () => {
    const { runtime, area, errors, next } = setup();
    await runtime.set([plain("chart", { level: "strict" }, "async () => 'drawn'")]);
    const result = next("chart");
    runtime.mountUse(area, use("chart"), { chart: { type: "string", value: "" } });
    // Once the frame's document has loaded, when its parent starts waiting for its runtime: busy for longer than a
    // frame may take to load it, as another frame's large module keeps a shared thread.
    await new Promise((loaded) => area.querySelector("iframe")?.addEventListener("load", loaded, { once: true }));
    const until = Date.now() + LOAD_MS + 1000;
    while (Date.now() < until);
    expect(await result).toBe("drawn");
    expect(errors).toEqual([]);
    expect(area.querySelectorAll("iframe")).toHaveLength(1);
  }, 30_000);

  it("gives a handle for each use: `update` sends it new params, `destroy` removes its frame", async () => {
    const { runtime, area, next } = setup();
    // It sets its input after an update, not in it: a renderer refuses `set` while it updates.
    const code = 'export default (target, { params, set }) => { set("result", JSON.stringify(params.label)); return { update: (next) => queueMicrotask(() => set("result", JSON.stringify(next.label))) }; };';
    await runtime.set([{ name: "label", language: "js", code, trust: { level: "strict" } }]);
    const labelled = (text: string): ExpandedComponent => ({ ...use("label"), params: [{ key: "label", breakpoint: null, value: text }, ...use("label").params] });
    const inputs = { label: { type: "string", value: "" } };
    const first = next("label");
    const handle = runtime.mountUse(area, labelled("one"), inputs);
    expect(await first).toBe("one");
    const second = next("label");
    handle.update(labelled("two"), inputs);
    expect(await second).toBe("two");
    handle.destroy();
    expect(area.querySelector("iframe")).toBeNull();
  });

  it("keeps compiled code by its source, so another document's runtime doesn't start a compile frame for it", async () => {
    const kept = new Map<string, CompiledModule>();
    const compiled: CompiledCache = {
      get: (key) => Promise.resolve(kept.get(key)),
      set: (key, code) => {
        kept.set(key, code);
        return Promise.resolve();
      },
    };
    const chart = (name: string): HostComponent => ({
      name,
      language: "jsx",
      code: `import { useEffect } from "react";
export default function Chart({ compmd }) {
  useEffect(() => { compmd.set("result", JSON.stringify("drawn")); }, []);
  return <svg role="img" aria-label="chart" />;
}`,
      trust: { level: "strict" },
    });
    const compileFrames = () => document.querySelectorAll("iframe[title=compile]").length;
    const first = setup({ compiled });
    await first.runtime.set([chart("chart")]);
    expect(compileFrames()).toBe(1);
    expect(kept.size).toBe(1);
    first.runtime.destroy();
    expect(compileFrames()).toBe(0);

    // Another document, the same source under another name: kept, so no compile frame starts, and it draws.
    const { runtime, area, next } = setup({ compiled });
    await runtime.set([chart("graph")]);
    expect(compileFrames()).toBe(0);
    const result = next("graph");
    runtime.mountUse(area, use("graph"), { graph: { type: "string", value: "" } });
    expect(await result).toBe("drawn");
  });

  it("says which component didn't compile, and shows its fallback", async () => {
    const { runtime, errors } = setup();
    await runtime.set([{ name: "broken", language: "jsx", code: "export default () => <b>;", trust: { level: "strict" } }]);
    expect(errors).toEqual([["broken", "failed", expect.any(String)]]);
    expect(runtime.code).toEqual([]);
  });

  // WebKit runs these frames in the page's own process, so a frame that spins freezes the host's page with it, and
  // nothing in the page can stop it (docs/running-components-in-the-sandbox.md, what a browser can't stop).
  const webkit = !navigator.userAgent.includes("Chrome");

  it.skipIf(webkit)("stops a frame that stops answering, while the host's page goes on (T9)", async () => {
    const { runtime, area, next } = setup();
    // It spins for longer than the timeout, then lets go: frames of one site share a process, which the tests after it need.
    await runtime.set([plain("spinner", { level: "strict" }, "async () => { setTimeout(() => { for (const end = Date.now() + 4000; Date.now() < end; ) {} }, 200); return 'started'; }")]);
    const started = next("spinner");
    const stopped = next("error:spinner");
    runtime.mountUse(area, use("spinner"), { spinner: { type: "string", value: "" } });
    expect(await started).toBe("started");
    // The host's page keeps running its own timers while the frame spins.
    let ticks = 0;
    const ticking = setInterval(() => (ticks += 1), 100);
    expect(await stopped).toEqual(["threw", "its frame stopped answering"]);
    clearInterval(ticking);
    expect(ticks).toBeGreaterThan(5);
    expect(area.querySelector("iframe")).toBeNull();
    expect(area.textContent).toBe("spinner's fallback");
  });

  it("says so when its frames never load their runtime, missing or refused by their policy, and shows the fallback", { timeout: 30_000 }, async () => {
    for (const base of [missing, refused]) {
      const { runtime, area, errors } = setup({ base });
      // The compile frame is the first to need its runtime: the component's code, TypeScript, never comes.
      await runtime.set([{ ...plain("chart", { level: "strict" }, "async () => 'drawn'"), language: "ts" }]);
      expect(errors, base).toEqual([["chart", "failed", expect.stringContaining(`the compile frame didn't load its runtime from ${base}strict.html`)]]);
      runtime.mountUse(area, use("chart"), { chart: { type: "string", value: "" } });
      expect(area.textContent).toBe("chart's fallback");
    }
  });

  it("keeps one document's frames from reading another's (T4)", async () => {
    const one = setup();
    const other = setup();
    await other.runtime.set([plain("secret", { level: "strict" }, "async (target) => { target.textContent = 'secret data'; return 'shown'; }")]);
    const shown = other.next("secret");
    other.runtime.mountUse(other.area, use("secret"), {});
    expect(await shown).toBe("shown");
    await one.runtime.set([
      plain(
        "reader",
        { level: "strict" },
        `async () => {
          const read = [];
          for (let i = 0; i < parent.frames.length; i++) {
            if (parent.frames[i] === window) continue;
            try { read.push(parent.frames[i].document.body.textContent); } catch { read.push("refused"); }
          }
          return read;
        }`,
      ),
    ]);
    const read = one.next("reader");
    one.runtime.mountUse(one.area, use("reader"), {});
    const got = (await read) as string[];
    expect(got.length).toBeGreaterThan(0);
    expect(got.every((entry) => entry === "refused")).toBe(true);
  });
});
