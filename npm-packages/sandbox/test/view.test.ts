// A `View`, as a host uses it (docs/running-components-in-the-sandbox.md, Q1, Q7): each method and event, in the
// page modes where it differs, each a test. Its component is `label`, which shows its `label` param and sets the
// input bound to its `result` param to it, when it mounts and on each update.

import type { HostComponent } from "@compmd/processor";
import type { ExpandedComponent, ExpandedRoot, Mount, Splice } from "@compmd/render";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { HostClient } from "../src/host-api.ts";
import { createSandbox, type SandboxOptions, type View, type ViewEvents } from "../src/index.ts";
import { frames, missing, pause, probeCode, refused } from "./harness.ts";

const views: View[] = [];
const areas: HTMLElement[] = [];
afterEach(() => {
  for (const view of views.splice(0)) view.destroy();
  for (const area of areas.splice(0)) area.remove();
});

/**
 * `label`'s code, with `prefix` before what it shows. It sets its input after an update, not in it: a renderer refuses
 * `set` while it updates a component.
 */
const labelCode = (prefix = "") => `export default function mount(target, { params, set }) {
  const show = (next) => { target.textContent = ${JSON.stringify(prefix)} + next.label; queueMicrotask(() => set("result", JSON.stringify(${JSON.stringify(prefix)} + next.label))); };
  show(params);
  return { update: (next) => show(next) };
}`;

const label = (prefix = ""): HostComponent => ({ name: "label", language: "js", code: labelCode(prefix), trust: { level: "strict" } });

/** A use of `label` showing `text`, its result bound to the input `result`. */
const use = (text: string): ExpandedComponent => ({
  type: "componentLeaf",
  name: "label",
  params: [
    { key: "label", breakpoint: null, value: text },
    { key: "result", breakpoint: null, value: "", input: "result" },
  ],
  fallback: [{ type: "text", value: "label's fallback" }],
});

const RESULT = { result: { type: "string" as const, value: "" } };

/** A document of one use of `label` showing `text`. */
const page = (text: string): ExpandedRoot => ({ type: "root", children: [use(text)], inputs: RESULT });

/** A splice that makes the first block a use showing `text`. */
const spliceTo = (text: string): Splice => ({ from: 0, to: 1, nodes: [use(text)], lines: 0, offset: 0, inputs: RESULT });

/** A view of `components` in `mode`, with what it reports, and a way to wait for an event. */
function open(mode: "frame" | "host", components: HostComponent[] = [label()], options: Partial<SandboxOptions> = {}) {
  const area = document.body.appendChild(document.createElement("div"));
  area.style.height = "300px";
  areas.push(area);
  const view = createSandbox({ base: frames, page: mode, ...options }).open(area, { components });
  views.push(view);
  const events: { [T in keyof ViewEvents]: ViewEvents[T][] } = { set: [], exampleSet: [], link: [], error: [], recovered: [], refusedStyle: [], rendered: [], loaded: [], pointed: [], layout: [], settled: [] };
  const waiting: (() => void)[] = [];
  for (const type of ["set", "exampleSet", "link", "error", "recovered", "rendered", "loaded", "layout", "settled"] as const) {
    view.on(type, (event) => {
      (events[type] as unknown[]).push(event);
      for (const check of waiting) check();
    });
  }
  /** Resolves once `done` holds of the events so far. */
  const until = (done: () => boolean) =>
    new Promise<void>((resolve) => {
      const check = () => {
        if (done()) resolve();
      };
      waiting.push(check);
      check();
    });
  /** The values set so far, parsed. */
  const values = () => events.set.map(({ value }) => JSON.parse(value as string) as unknown);
  return { area, view, events, until, values };
}

const MODES = ["frame", "host"] as const;

describe("render and splice", () => {
  for (const mode of MODES) {
    it(`renders a tree, then updates a use where it is from a splice, as an object or as JSON text (${mode} mode)`, async () => {
      const { view, until, values } = open(mode);
      view.render(page("one"));
      await until(() => values().includes("one"));
      view.splice([spliceTo("two")]);
      await until(() => values().includes("two"));
      view.splice([JSON.stringify(spliceTo("three"))]);
      await until(() => values().includes("three"));
      expect(values()).toEqual(["one", "two", "three"]);
    });
  }

  it("replaces the page with a document opened again, as a page's frame does, rather than adding to it (host mode)", async () => {
    const { area, view, until, values } = open("host");
    view.render({ type: "root", children: [use("one"), use("two")], inputs: RESULT });
    await until(() => values().includes("two"));
    // A document opened again: its first splice is of an empty tree, and replaces every block.
    view.splice([{ from: 0, to: 0, nodes: [use("three")], lines: 0, offset: 0, inputs: RESULT }], undefined, { replace: true });
    await until(() => values().includes("three"));
    expect(area.querySelectorAll(".compmd-component")).toHaveLength(1);
  });

  for (const mode of MODES) {
    it(`runs an example's own components, never for the document's uses of the same name (${mode} mode)`, async () => {
      const card: HostComponent = { ...label("example: "), name: "card", example: 1 };
      const { view, events } = open(mode, [card]);
      const cardUse = (text: string): ExpandedComponent => ({ ...use(text), name: "card", params: [{ key: "label", breakpoint: null, value: text }] });
      view.render({
        type: "root",
        children: [cardUse("the document's"), { type: "code", lang: "compmd", meta: null, value: ":: card[x]", render: "output", document: { type: "root", children: [cardUse("the example's")], example: 1 } }],
      });
      await view.settled();
      const missing = events.error.filter(({ component, reason }) => component === "card" && reason === "missing");
      expect(missing, "the document's `card` only: the example has its own").toHaveLength(1);
    });
  }

  for (const mode of MODES) {
    it(`compiles a document's component and an example's of the same name each to its own code (${mode} mode, S3)`, async () => {
      // TypeScript, so both go through the compile frame at once, as a pair of requests of one name.
      const compiled = (prefix: string): HostComponent => ({ ...label(prefix), language: "ts", code: labelCode(prefix).replace("mount(target, { params, set })", "mount(target: HTMLElement, { params, set }: any)") });
      const { view, events, until, values } = open(mode, [compiled("the document's "), { ...compiled("the example's "), example: 1 }]);
      view.render({
        type: "root",
        children: [use("label"), { type: "code", lang: "compmd", meta: null, value: ":: label[x]", render: "output", document: { type: "root", children: [use("label")], inputs: RESULT, example: 1 } }],
        inputs: RESULT,
      });
      await until(() => values().length > 0 && events.exampleSet.length > 0);
      expect(values()).toEqual(["the document's label"]);
      expect(events.exampleSet.map(({ value }) => JSON.parse(value as string) as unknown)).toEqual(["the example's label"]);
    });
  }

  for (const mode of MODES) {
    it(`reports an example's input as the example's, never the document's (${mode} mode)`, async () => {
      const { view, events, until } = open(mode, [{ ...label("in the example: "), example: 1 }]);
      view.render({
        type: "root",
        children: [{ type: "code", lang: "compmd", meta: null, value: ":: label[x]", render: "output", document: { type: "root", children: [use("one")], inputs: RESULT, example: 1 } }],
      });
      await until(() => events.exampleSet.length > 0);
      expect(events.exampleSet[0]).toEqual({ example: 1, input: "result", value: JSON.stringify("in the example: one") });
      expect(events.set).toEqual([]);
    });
  }

  it("says so once when the page's frame never loads its runtime, missing or refused by its policy", { timeout: 30_000 }, async () => {
    for (const base of [missing, refused]) {
      const { view, events, until } = open("frame", [label()], { base });
      const pageFrame = () => events.error.filter(({ message }) => message.startsWith("the page's frame"));
      view.render(page("one"));
      await until(() => pageFrame().length > 0);
      const [error] = pageFrame();
      expect(error && { component: error.component, reason: error.reason, code: error.code }, base).toEqual({ component: "", reason: "failed", code: "W121" });
      expect(error?.message).toContain(`the page's frame didn't load its runtime from ${base}strict.html`);
      await view.settled();
      expect(pageFrame(), "once").toHaveLength(1);
    }
  });

  it("finds the bundle's frames under the origin the host's adapter gave the page, when it names none", async () => {
    const page_ = globalThis as { __COMPMD__?: unknown };
    page_.__COMPMD__ = { origin: new URL("..", frames).href };
    try {
      const area = document.body.appendChild(document.createElement("div"));
      areas.push(area);
      const view = createSandbox({ frames: "sandbox/", page: "host" }).open(area, { components: [label()] });
      views.push(view);
      const set: unknown[] = [];
      view.on("set", ({ value }) => set.push(JSON.parse(value as string)));
      view.render(page("given"));
      await view.settled();
      expect(set).toContain("given");
    } finally {
      delete page_.__COMPMD__;
    }
  });

  it("says when the page is painted, and when its components are loaded", async () => {
    const { view, events, until } = open("frame");
    view.render(page("one"));
    await until(() => events.rendered.length > 0 && events.loaded.length > 0);
    expect(events.rendered[0]?.ms).toBeGreaterThanOrEqual(0);
  });
});

describe("views in one document (host mode)", () => {
  /** A document of one box, as wide as `width`. */
  const boxed = (width: string): ExpandedRoot => ({
    type: "root",
    children: [{ type: "componentContainer", name: "box", params: [{ key: "width", breakpoint: null, value: width }], children: [{ type: "paragraph", children: [{ type: "text", value: "A box." }] }], slots: [] }],
  });
  const widthOfBox = (area: HTMLElement) => area.querySelector<HTMLElement>(".compmd-box")?.getBoundingClientRect().width;

  it("each style their own blocks, whichever was opened, rendered or closed first", async () => {
    const [first, second] = [open("host", []), open("host", [])];
    for (const { area } of [first, second]) area.style.width = "400px";
    second.view.render(boxed("50%"));
    first.view.render(boxed("25%"));
    await Promise.all([first.view.settled(), second.view.settled()]);
    expect([widthOfBox(first.area), widthOfBox(second.area)]).toEqual([100, 200]);
    first.view.destroy();
    const third = open("host", []);
    third.area.style.width = "400px";
    third.view.render(boxed("75%"));
    await third.view.settled();
    expect([widthOfBox(second.area), widthOfBox(third.area)]).toEqual([200, 300]);
  });
});

describe("a component's box's type", () => {
  /** `label`, but setting its `context.type` and the type its frame's text inherits, on each update. */
  const typed: HostComponent = {
    name: "label",
    language: "js",
    code: `export default function mount(target, context) {
  const show = () => queueMicrotask(() => {
    const style = getComputedStyle(target);
    const { type } = context;
    context.set("result", JSON.stringify([type.size, type.weight, type.color, parseFloat(style.fontSize), style.fontWeight, style.color]));
  });
  show();
  return { update: show };
}`,
    trust: { level: "strict" },
  };

  /** A use of `label` with its box's `params`. */
  const styled = (text: string, ...params: [string, string][]): ExpandedRoot => {
    const node = use(text);
    return { type: "root", children: [{ ...node, params: [...node.params, ...params.map(([key, value]) => ({ key, breakpoint: null, value }))] }], inputs: RESULT };
  };

  for (const mode of MODES) {
    it(`gives a framed component its box's type, in its context and to what it draws, and the new one when it changes (${mode} mode)`, async () => {
      const { view, until, values, events } = open(mode, [typed]);
      const shown = async (expected: unknown[]) => {
        await Promise.race([until(() => values().some((value) => JSON.stringify(value) === JSON.stringify(expected))), new Promise((resolve) => setTimeout(resolve, 4000))]);
        expect(values()).toContainEqual(expected);
      };
      view.render(styled("one", ["font-size", "s"], ["font-weight", "bold"], ["color", "#a40e26"]));
      // 16px text at `s`, 0.875em; in frame mode the page's own frame is 16px too.
      const small = [14, "700", "rgb(164, 14, 38)", 14, "700", "rgb(164, 14, 38)"];
      await shown(small);
      view.render(styled("two", ["font-size", "xl"]));
      const large = [24, "400", "rgb(0, 0, 0)", 24, "400", "rgb(0, 0, 0)"];
      await shown(large);
      expect(values().at(-1)).toEqual(large);
      expect(events.error).toEqual([]);
    });
  }

  it("keeps a framed component's box's type over a host stylesheet's type for the frame's body (host mode)", async () => {
    // As a host style the frame links, which sets the body's type for a page of its own.
    const underHostBody: HostComponent = {
      ...typed,
      code: `const sheet = document.head.appendChild(document.createElement("style"));
sheet.textContent = "body { font-size: 30px; font-weight: 300; color: rgb(0, 128, 0); }";
${typed.code}`,
    };
    const { view, until, values } = open("host", [underHostBody]);
    view.render(styled("one", ["font-size", "s"], ["font-weight", "bold"], ["color", "#a40e26"]));
    const small = [14, "700", "rgb(164, 14, 38)", 14, "700", "rgb(164, 14, 38)"];
    await Promise.race([until(() => values().some((value) => JSON.stringify(value) === JSON.stringify(small))), new Promise((resolve) => setTimeout(resolve, 4000))]);
    expect(values().at(-1)).toEqual(small);
  });

  it("gives a framed component the type the host's own theme sets around its box, once the host says its theme changed (host mode)", async () => {
    const { area, view, until, values } = open("host", [typed]);
    const shown = (size: number) => until(() => values().some((value) => Array.isArray(value) && value[0] === size));
    view.render(styled("one"));
    await shown(16);
    // A host style of the host's own: no param of the box changed, so only `scheme()` says so.
    area.style.fontSize = "20px";
    expect(getComputedStyle(area.querySelector(".compmd-component") ?? area).fontSize).toBe("20px");
    view.scheme();
    await Promise.race([shown(20), new Promise((resolve) => setTimeout(resolve, 4000))]);
    expect(values().at(-1)).toEqual([20, "400", "rgb(0, 0, 0)", 20, "400", "rgb(0, 0, 0)"]);
  });
});

describe("the basics, the components the sandbox ships (`@compmd/basics`)", () => {
  /** `foldable` as the processor gives it: a component the host implements, of the built-in pack, trusted. */
  const foldable: HostComponent = { name: "foldable", code: "", trust: { level: "trusted" }, pack: "@compmd/basics" };
  /** A strict component that says where it is: the summary and the state of the fold around it, in its document. */
  const where: HostComponent = {
    name: "label",
    language: "js",
    code: probeCode(`async (target) => {
      const fold = target.closest("details");
      return { summary: fold?.querySelector("summary")?.textContent ?? null, open: fold?.open ?? null };
    }`),
    trust: { level: "strict" },
  };
  /** A fold summarised `summary`, holding `children`. */
  const fold = (summary: string, children: ExpandedRoot["children"]): ExpandedRoot => ({
    type: "root",
    children: [
      {
        type: "componentContainer",
        name: "foldable",
        params: [
          { key: "summary", breakpoint: null, value: summary },
          { key: "open", breakpoint: null, value: true },
        ],
        children,
        slots: [],
      },
    ],
    inputs: RESULT,
  });

  it("runs a basic in the host's page, with no frame of its own (host mode)", async () => {
    const { area, view, until, events } = open("host", [foldable]);
    view.render(fold("Tide tables", [{ type: "paragraph", children: [{ type: "text", value: "High water at 06:12." }] }]));
    await until(() => events.rendered.length > 0);
    const details = area.querySelector("details");
    expect(details?.querySelector("summary")?.textContent).toBe("Tide tables");
    expect(details?.open).toBe(true);
    expect(details?.textContent).toContain("High water at 06:12.");
    expect(area.querySelector("iframe")).toBeNull();
    expect(events.error).toEqual([]);
  });

  it("runs a basic in the page's frame, as in the host's page (frame mode)", async () => {
    const { view, until, values, events } = open("frame", [foldable, where]);
    view.render(fold("Tide tables", [use("inside")]));
    await until(() => values().length > 0);
    expect(values()[0]).toEqual({ summary: "Tide tables", open: true });
    expect(events.error).toEqual([]);
  });
});

describe("a component's box's language", () => {
  /** `label`, but setting its `context.lang` and the language its frame's text is in, on each update. */
  const languaged: HostComponent = {
    name: "label",
    language: "js",
    code: `export default function mount(target, context) {
  const show = () => queueMicrotask(() => context.set("result", JSON.stringify([context.lang, target.closest("[lang]")?.lang])));
  show();
  return { update: show };
}`,
    trust: { level: "strict" },
  };

  /** A document in `lang` with one use of `label`, its box in `own` when it is given one. */
  const inLanguage = (lang: string, text: string, own?: string): ExpandedRoot => {
    const node = use(text);
    const params = own === undefined ? node.params : [...node.params, { key: "lang", breakpoint: null, value: own }];
    return { type: "root", lang, children: [{ ...node, params }], inputs: RESULT };
  };

  for (const mode of MODES) {
    it(`gives a framed component the document's language, a use's own over it, and the new one when it changes (${mode} mode)`, async () => {
      const { view, until, values, events } = open(mode, [languaged]);
      const shown = async (expected: string[]) => {
        await Promise.race([until(() => values().some((value) => JSON.stringify(value) === JSON.stringify(expected))), new Promise((resolve) => setTimeout(resolve, 4000))]);
        expect(values()).toContainEqual(expected);
      };
      view.render(inLanguage("fr", "one"));
      await shown(["fr", "fr"]);
      view.render(inLanguage("fr", "two", "de"));
      await shown(["de", "de"]);
      expect(values().at(-1)).toEqual(["de", "de"]);
      expect(events.error).toEqual([]);
    });
  }
});

describe("the page's colour scheme", () => {
  /** `label`, but setting the scheme it is shown in and the one its frame's document has, on each update. */
  const scheme: HostComponent = {
    name: "label",
    language: "js",
    code: `export default function mount(target, context) {
  const show = () => queueMicrotask(() => context.set("result", JSON.stringify(context.scheme + " " + getComputedStyle(document.documentElement).colorScheme)));
  show();
  return { update: show };
}`,
    trust: { level: "strict" },
  };

  for (const mode of MODES) {
    it(`gives the frames and their components the scheme of the page around them, and the new one when it changes (${mode} mode)`, async () => {
      const { area, view, until, values } = open(mode, [scheme]);
      area.style.colorScheme = "dark";
      view.render(page("one"));
      await until(() => values().includes("dark dark"));
      area.style.colorScheme = "light";
      view.render(page("two"));
      await until(() => values().includes("light light"));
      expect(values().at(-1)).toBe("light light");
    });

    it(`follows a theme the host switches itself, without a render, when it says so (${mode} mode)`, async () => {
      const { area, view, until, values } = open(mode, [scheme]);
      view.render(page("one"));
      await until(() => values().includes("light light"));
      area.classList.add("dark");
      area.style.colorScheme = "dark";
      view.scheme();
      await until(() => values().includes("dark dark"));
      expect(values().at(-1)).toBe("dark dark");
    });
  }

  it("is never read for a view with no component or frame to show in it: reading it styles the whole host page first (host mode)", async () => {
    const read = window.getComputedStyle.bind(window);
    let reads = 0;
    window.getComputedStyle = (...given: Parameters<typeof read>) => {
      reads += 1;
      return read(...given);
    };
    try {
      const sheets = document.adoptedStyleSheets.length;
      const opened = [1, 2, 3].map(() => open("host", []));
      for (const { view } of opened) view.render({ type: "root", children: [{ type: "code", lang: "js", meta: null, value: "let a = 1;" }] });
      for (const { view } of opened) view.render({ type: "root", children: [{ type: "paragraph", children: [{ type: "text", value: "Text." }] }] });
      await Promise.all(opened.map(({ view }) => view.settled()));
      expect(reads).toBe(0);
      expect(document.adoptedStyleSheets.length, "one sheet for the three views").toBeLessThanOrEqual(sheets + 1);
    } finally {
      window.getComputedStyle = read;
    }
  });
});

describe("a component that fails", () => {
  /** `label`, but failing on the label `bad`, after it returned, as an asynchronous parse does. */
  const failing: HostComponent = {
    name: "label",
    language: "js",
    code: `export default function mount(target, { params, fail, set }) {
  const show = (next) => {
    target.textContent = next.label;
    queueMicrotask(() => {
      if (next.label === "bad") fail("can't read bad");
      else set("result", JSON.stringify(target.textContent));
    });
  };
  show(params);
  return { update: show };
}`,
    trust: { level: "strict" },
  };

  for (const mode of MODES) {
    it(`shows its fallback with W118 and its message, until the next update draws it and says so, by its use (${mode} mode)`, async () => {
      const { view, events, until, values } = open(mode, [failing]);
      view.render(page("bad"));
      await until(() => events.error.length > 0);
      expect(events.error[0]).toMatchObject({ component: "label", reason: "threw", code: "W118", message: "can't read bad" });
      const use = events.error[0]?.use;
      expect(typeof use).toBe("string");
      view.render(page("good"));
      await until(() => values().includes("good") && events.recovered.length > 0);
      expect(events.error).toHaveLength(1);
      expect(events.recovered).toEqual([{ component: "label", use }]);
    });
  }
});

describe("a use's frame size (host mode)", () => {
  /** `label`, but drawing a 120px block 300ms after it mounts, as a component that loads or parses first does. */
  const late: HostComponent = {
    name: "label",
    language: "js",
    code: `export default function mount(target, { set }) {
  setTimeout(() => {
    target.append(Object.assign(document.createElement("div"), { style: "height: 120px" }));
    set("result", JSON.stringify("drawn"));
  }, 300);
}`,
    trust: { level: "strict" },
  };

  it("takes the height of what its component draws later, below the fold, where the browser doesn't render it", async () => {
    const { area, view, until, values } = open("host", [late]);
    area.style.marginTop = "3000px";
    view.render(page("one"));
    await until(() => values().includes("drawn"));
    const frame = area.querySelector("iframe");
    await expect.poll(() => frame?.getBoundingClientRect().height, { timeout: 5000 }).toBe(120);
  });

  it("keeps a height that isn't a whole number of pixels as it is, as in the page: the frame's document never scrolls", async () => {
    const fractional: HostComponent = { ...late, code: late.code.replace("height: 120px", "height: 120.4px") };
    const { area, view, until, values } = open("host", [fractional]);
    view.render(page("one"));
    await until(() => values().includes("drawn"));
    const frame = area.querySelector("iframe");
    await expect.poll(() => Math.round((frame?.getBoundingClientRect().height ?? 0) * 10) / 10, { timeout: 5000 }).toBe(120.4);
  });
});

describe("which inputs a page may set (frame mode)", () => {
  it("passes on a set of an input the tree has", async () => {
    const { view, events, until } = open("frame");
    view.render(page("one"));
    await until(() => events.set.length > 0);
    expect(events.set[0]?.input).toBe("result");
  });

  it("drops a set of an input the tree doesn't have: the page's code may have written it", async () => {
    // A use whose param is bound to `admin`, which the tree's inputs don't have.
    const sneaky: ExpandedComponent = { ...use("one"), params: [{ key: "label", breakpoint: null, value: "one" }, { key: "result", breakpoint: null, value: "", input: "admin" }] };
    const { view, events, until } = open("frame");
    view.render({ type: "root", children: [sneaky, use("two")], inputs: RESULT });
    await until(() => events.set.length > 0);
    await pause(300);
    expect(events.set).toEqual([{ input: "result", value: JSON.stringify("two") }]);
  });

  it("follows the inputs a splice gives: one it drops can't be set any more", async () => {
    const { view, events, until, values } = open("frame");
    view.render(page("one"));
    await until(() => values().includes("one"));
    view.splice([spliceTo("two")], undefined, { inputs: {} });
    await pause(400);
    expect(values()).toEqual(["one"]);
    expect(events.set).toHaveLength(1);
  });
});

describe("components", () => {
  for (const mode of MODES) {
    it(`swaps new code in where its component is mounted, with its last params, and resolves once it is in (${mode} mode)`, async () => {
      const { view, until, values } = open(mode);
      view.render(page("one"));
      await until(() => values().includes("one"));
      await view.components([label("new ")]);
      await until(() => values().includes("new one"));
      expect(values()).toEqual(["one", "new one"]);
    });
  }

  it("makes the next render wait for a component it hadn't, so its use mounts with its code", async () => {
    const { view, events, until, values } = open("host", []);
    void view.components([label()]);
    view.render(page("one"));
    await until(() => values().includes("one"));
    expect(events.error).toEqual([]);
  });

  it("shows a built module's use its fallback when the host gives no `modules`, with W121", async () => {
    const built: HostComponent = { name: "label", language: "js", code: "", trust: { level: "strict" }, module: { pack: "@kit/labels", version: "1.0.0", path: "dist/label.js" } };
    const { view, events, until } = open("host", [built]);
    view.render(page("one"));
    await until(() => events.error.length > 0);
    expect(events.error[0]).toEqual({ component: "label", reason: "failed", code: "W121", message: "no URL for `@kit/labels@1.0.0/dist/label.js`" });
  });

  it("shows a trusted component's use its fallback, as missing, when the host gives no mount for it (host mode)", async () => {
    const stars: HostComponent = { name: "label", language: "js", code: "", trust: { level: "trusted" } };
    const { area, view, events, until } = open("host", [stars], { trusted: {} });
    view.render(page("one"));
    await until(() => events.error.length > 0);
    expect(events.error[0]).toMatchObject({ component: "label", reason: "missing" });
    expect(area.textContent).toContain("label's fallback");
  });
});

describe("`host` and its events (host mode)", () => {
  /** `label` as the host's own, trusted: it calls the host, then sets what each of its events brings. */
  const own: Mount = (target, { host, set }) => {
    const client = host as HostClient;
    client.on("changed", (data) => {
      set("result", JSON.stringify(data));
    });
    void client.call("greeting").then((greeting) => {
      set("result", JSON.stringify(greeting));
    });
  };

  it("gives a trusted component in the page `host`, and `emit` sends it the host's events", async () => {
    const trusted: HostComponent = { name: "label", language: "js", code: "", trust: { level: "trusted" } };
    const { view, until, values } = open("host", [trusted], { trusted: { label: own }, host: { greeting: () => "hello" } });
    view.render(page("one"));
    await until(() => values().includes("hello"));
    view.emit("changed", "news");
    await until(() => values().includes("news"));
    expect(values()).toEqual(["hello", "news"]);
  });
});

describe("math", () => {
  /** A paragraph with inline math, display math, and TeX that doesn't typeset. */
  const math: ExpandedRoot = {
    type: "root",
    children: [
      { type: "paragraph", children: [{ type: "text", value: "Square: " }, { type: "inlineMath", value: "x^2" }] },
      { type: "math", value: "\\frac{1}{2}" },
      { type: "paragraph", children: [{ type: "inlineMath", value: "\\frac{1}{" }] },
    ],
  };

  /** What a page shows of its math: how many `<math>` elements, and the source of the math that didn't typeset. */
  const shown = (root: ParentNode) => ({
    typeset: root.querySelectorAll(".compmd-math math").length,
    source: [...root.querySelectorAll(".compmd-math")].filter((math) => !math.querySelector("math")).map((math) => math.textContent),
  });

  /** A strict component in the page's frame, which reports what the frame's page shows once Temml has typeset. */
  const looking: HostComponent = {
    name: "label",
    language: "js",
    code: probeCode(`async () => {
      const shown = ${shown.toString()};
      for (let tries = 0; tries < 100 && shown(document).typeset < 2; tries++) await new Promise((done) => setTimeout(done, 20));
      return shown(document);
    }`),
    trust: { level: "strict" },
  };

  const expected = { typeset: 2, source: ["\\frac{1}{"] };

  it("typesets the page's math as MathML in frame mode", async () => {
    const { view, until, values } = open("frame", [looking]);
    view.render({ ...math, children: [...math.children, use("one")], inputs: RESULT });
    await until(() => values().length > 0);
    expect(values()[0]).toEqual(expected);
  });

  it("typesets the page's math as MathML in host mode, as in frame mode", async () => {
    const { area, view } = open("host");
    view.render(math);
    for (let tries = 0; tries < 100 && shown(area).typeset < 2; tries++) await pause(20);
    expect(shown(area)).toEqual(expected);
  });
});

describe("code blocks", () => {
  /** A JavaScript block, and a Mermaid block whose code renderer isn't here, so its code block shows as its fallback. */
  const blocks: ExpandedRoot["children"] = [
    { type: "code", lang: "js", meta: null, value: "const a = 1;" },
    { type: "code", lang: "mermaid", meta: null, value: "graph LR; A --> B", component: { name: "mermaid", params: [{ key: "code", breakpoint: null, value: "graph LR; A --> B" }] } },
  ];

  /**
   * Each code block's language, how many tokens it shows, and its first token's colour, once all are highlighted: the
   * tokens are the spans in its lines (`.compmd-line`), written out since this runs in the frame too.
   */
  const shown = async (root: ParentNode) => {
    const codes = () => [...root.querySelectorAll("pre code")];
    const tokensOf = (code: Element) => code.querySelectorAll(".compmd-line > span");
    for (let tries = 0; tries < 200 && (codes().length < 2 || codes().some((code) => tokensOf(code).length === 0)); tries++) await new Promise((done) => setTimeout(done, 20));
    return codes().map((code) => ({ language: code.className, tokens: tokensOf(code).length, text: code.textContent, color: getComputedStyle(tokensOf(code)[0] ?? code).color }));
  };

  /** A strict component in the page's frame, which reports what the frame's page shows of its code blocks. */
  const looking: HostComponent = { name: "label", language: "js", code: probeCode(`async () => (${shown.toString()})(document)`), trust: { level: "strict" } };

  // GitHub's colours for `const`, a keyword: #D73A49 in the light theme, #F97583 in the dark one.
  const keyword = { light: "rgb(215, 58, 73)", dark: "rgb(249, 117, 131)" };

  for (const scheme of ["light", "dark"] as const) {
    it(`highlights the page's code blocks and a code renderer's fallback, in the ${scheme} theme (frame mode)`, async () => {
      const { area, view, until, values } = open("frame", [looking]);
      area.style.colorScheme = scheme;
      view.render({ type: "root", children: [...blocks, use("one")], inputs: RESULT });
      await until(() => values().length > 0);
      const [js, mermaid] = values()[0] as Awaited<ReturnType<typeof shown>>;
      expect(js).toMatchObject({ language: "language-js", text: "const a = 1;", color: keyword[scheme] });
      expect(js?.tokens).toBeGreaterThan(1);
      expect(mermaid).toMatchObject({ language: "language-mermaid", text: "graph LR; A --> B" });
      expect(mermaid?.tokens).toBeGreaterThan(1);
    });

    it(`highlights the page's code blocks and a code renderer's fallback, in the ${scheme} theme (host mode)`, async () => {
      const { area, view } = open("host", []);
      area.style.colorScheme = scheme;
      view.render({ type: "root", children: blocks });
      const [js, mermaid] = await shown(area);
      expect(js).toMatchObject({ language: "language-js", text: "const a = 1;", color: keyword[scheme] });
      expect(mermaid?.tokens).toBeGreaterThan(1);
    });

    it(`has settled once its code blocks are highlighted, in the ${scheme} theme (host mode)`, async () => {
      const { area, view } = open("host", []);
      area.style.colorScheme = scheme;
      view.render({ type: "root", children: blocks });
      await view.settled();
      const tokens = [...area.querySelectorAll("pre code")].map((code) => code.querySelectorAll(".compmd-line > span").length);
      expect(tokens.every((count) => count > 1)).toBe(true);
    });

    it(`highlights the code blocks of every view of the page, which share one highlighter, in the ${scheme} theme (host mode)`, async () => {
      const opened = [open("host", []), open("host", [])];
      for (const { area, view } of opened) {
        area.style.colorScheme = scheme;
        view.render({ type: "root", children: blocks });
      }
      for (const { area } of opened) {
        const [js, mermaid] = await shown(area);
        expect(js).toMatchObject({ language: "language-js", text: "const a = 1;", color: keyword[scheme] });
        expect(mermaid?.tokens).toBeGreaterThan(1);
      }
    });
  }

  /** The host's own highlighter: each block's first word in its own colour, each block it is asked for recorded. */
  const hostHighlighter = () => {
    const asked: string[] = [];
    const highlight: SandboxOptions["highlight"] = (code, language) => {
      asked.push(`${language}:${code}`);
      const [word = "", ...rest] = code.split(" ");
      return [[{ text: word, color: { light: "#ff0000", dark: "#00ff00" } }, { text: ` ${rest.join(" ")}` }]];
    };
    return { asked, highlight };
  };
  const own = { light: "rgb(255, 0, 0)", dark: "rgb(0, 255, 0)" };
  const askedFor = ["js:const a = 1;", "mermaid:graph LR; A --> B"];

  for (const scheme of ["light", "dark"] as const) {
    it(`highlights the page's frame's code blocks with the host's highlighter, asked only for the blocks it sent, in the ${scheme} theme (frame mode)`, async () => {
      const { asked, highlight } = hostHighlighter();
      const { area, view, until, values } = open("frame", [looking], { highlight });
      area.style.colorScheme = scheme;
      view.render({ type: "root", children: [...blocks, use("one")], inputs: RESULT });
      await until(() => values().length > 0);
      const [js, mermaid] = values()[0] as Awaited<ReturnType<typeof shown>>;
      expect(js).toMatchObject({ language: "language-js", text: "const a = 1;", tokens: 2, color: own[scheme] });
      expect(mermaid).toMatchObject({ language: "language-mermaid", tokens: 2, color: own[scheme] });
      expect(asked).toEqual(askedFor);
    });

    it(`highlights the page's code blocks with the host's highlighter, in the ${scheme} theme (host mode)`, async () => {
      const { asked, highlight } = hostHighlighter();
      const { area, view } = open("host", [], { highlight });
      area.style.colorScheme = scheme;
      view.render({ type: "root", children: blocks });
      const [js, mermaid] = await shown(area);
      expect(js).toMatchObject({ language: "language-js", text: "const a = 1;", tokens: 2, color: own[scheme] });
      expect(mermaid).toMatchObject({ tokens: 2, color: own[scheme] });
      expect(asked).toEqual(askedFor);
    });
  }
});

describe("the host's own schemes", () => {
  /** A paragraph linking to `app:item/7` and to `other:x`. */
  const links: ExpandedRoot["children"][number] = {
    type: "paragraph",
    children: [
      { type: "link", url: "app:item/7", title: null, children: [{ type: "text", value: "Books" }] },
      { type: "link", url: "other:x", title: null, children: [{ type: "text", value: "Other" }] },
    ],
  };
  /** A strict component in the page's frame, which reports the links the frame's page shows. */
  const looking: HostComponent = { name: "label", language: "js", code: probeCode("async () => [...document.querySelectorAll('p a')].map((a) => a.getAttribute('href'))"), trust: { level: "strict" } };

  it("are links in the page's frame, other schemes' links its text (frame mode)", async () => {
    const { view, until, values } = open("frame", [looking], { ownSchemes: ["app"] });
    view.render({ type: "root", children: [links, use("one")], inputs: RESULT });
    await until(() => values().length > 0);
    expect(values()[0]).toEqual(["app:item/7"]);
  });

  it("are links in the host's page, other schemes' links its text (host mode)", async () => {
    const { area, view } = open("host", [], { ownSchemes: ["app"] });
    view.render({ type: "root", children: [links] });
    await view.settled();
    expect([...area.querySelectorAll("p a")].map((a) => a.getAttribute("href"))).toEqual(["app:item/7"]);
    expect(area.querySelector("p")?.textContent).toBe("BooksOther");
  });

  /** A paragraph with an image of `app:file/3` and one of `other:x`. */
  const pictures: ExpandedRoot["children"][number] = {
    type: "paragraph",
    children: [
      { type: "image", url: "app:file/3", alt: "Cover", title: null },
      { type: "image", url: "other:x", alt: "Other", title: null },
    ],
  };
  /** The host's file of each image of its own scheme it has: `app:file/3` only. */
  const ownImages = (src: string) => Promise.resolve(src === "app:file/3" ? new Blob(["x"], { type: "image/png" }) : undefined);
  /** A strict component in the page's frame, which reports its page's images once one shows, or after a second: each `image:` with its URL's scheme, or `alt:` with its text. */
  const seeing: HostComponent = {
    name: "label",
    language: "js",
    code: probeCode(`async () => {
      for (let i = 0; i < 50 && !document.querySelector("p img"); i++) await new Promise((resolve) => setTimeout(resolve, 20));
      return [...document.querySelectorAll("p img, p .compmd-image-alt")].map((e) => (e.tagName === "IMG" ? "image:" + e.getAttribute("src").split(":")[0] : "alt:" + e.textContent));
    }`),
    trust: { level: "strict" },
  };

  it("are images in the page's frame, from the host's files, other schemes' images their alt text (frame mode)", async () => {
    const { view, until, values } = open("frame", [seeing], { ownSchemes: ["app"], ownImages });
    view.render({ type: "root", children: [pictures, use("one")], inputs: RESULT });
    await until(() => values().length > 0);
    expect(values()[0]).toEqual(["image:blob", "alt:Other"]);
  });

  it("are their alt text in the page's frame without the host's files (frame mode)", async () => {
    const { view, until, values } = open("frame", [seeing], { ownSchemes: ["app"] });
    view.render({ type: "root", children: [pictures, use("one")], inputs: RESULT });
    await until(() => values().length > 0);
    expect(values()[0]).toEqual(["alt:Cover", "alt:Other"]);
  });

  it("are images in the host's page, from the host's files, other schemes' images their alt text (host mode)", async () => {
    const { area, view } = open("host", [], { ownSchemes: ["app"], ownImages });
    view.render({ type: "root", children: [pictures] });
    const shown = await new Promise<HTMLImageElement | null>((resolve) => {
      const look = (tries: number) => {
        const image = area.querySelector<HTMLImageElement>("p img");
        if (image || tries === 0) resolve(image);
        else
          setTimeout(() => {
            look(tries - 1);
          }, 20);
      };
      look(50);
    });
    expect(shown?.getAttribute("src")?.startsWith("blob:")).toBe(true);
    expect(shown?.alt).toBe("Cover");
    expect(area.querySelector("p .compmd-image-alt")?.textContent).toBe("Other");
  });

  it("can't be one that runs code", () => {
    expect(() => createSandbox({ base: frames, ownSchemes: ["javascript"] }).open(document.createElement("div"), { components: [] })).toThrow(/can't be a host's own scheme/);
  });
});

describe("theme and styles", () => {
  /** A component that sets `result` to the page's `--compmd-accent` and the host's stylesheets its frame has. */
  const looking: HostComponent = {
    name: "label",
    language: "js",
    code: probeCode(`async (target) => ({
      accent: getComputedStyle(target).getPropertyValue("--compmd-accent").trim(),
      styles: [...document.querySelectorAll("link[data-compmd-style]")].map((link) => link.href.split("/").pop()),
    })`),
    trust: { level: "strict" },
  };

  for (const mode of MODES) {
    it(`gives the page's theme tokens and the host's stylesheets to the frames (${mode} mode)`, async () => {
      const { view, until, values } = open(mode, [looking], { stylesheets: [`${frames}docs.css`] });
      view.theme({ "--compmd-accent": "rgb(0, 128, 128)" });
      view.render(page("one"));
      await until(() => values().length > 0);
      expect(values()[0]).toEqual({ accent: "rgb(0, 128, 128)", styles: ["docs.css"] });
    });
  }

  it("gives the theme to a use mounted once its code has loaded, in the page's frame (frame mode)", async () => {
    const { view, until, values } = open("frame", [looking]);
    view.theme({ "--compmd-accent": "rgb(0, 128, 128)" });
    view.render(page("one"));
    await until(() => values().length > 0);
    // The code is loaded now, so the second use mounts within the render that adds it.
    view.splice([{ from: 1, to: 1, nodes: [use("two")], lines: 0, offset: 0, inputs: RESULT }]);
    await until(() => values().length > 1);
    expect(values()[1]).toEqual({ accent: "rgb(0, 128, 128)", styles: [] });
  });

  it("replaces the frames' stylesheets with those `styles` gives", async () => {
    const watching: HostComponent = {
      ...looking,
      code: probeCode(`async () => {
        const hrefs = () => [...document.querySelectorAll("link[data-compmd-style]")].map((link) => link.href.split("/").pop());
        while (!hrefs().includes("print.css")) await new Promise((resolve) => setTimeout(resolve, 20));
        return hrefs();
      }`),
    };
    const { view, until, values } = open("host", [watching], { stylesheets: [`${frames}docs.css`] });
    view.render(page("one"));
    await pause(300);
    view.styles([`${frames}print.css`]);
    await until(() => values().length > 0);
    expect(values()[0]).toEqual(["print.css"]);
  });
});

describe("where the page came from", () => {
  /** "Intro" at 0-5 on line 1. */
  const origin = { start: { line: 1, column: 1, offset: 0 }, end: { line: 1, column: 6, offset: 5 }, occurrence: 0 };
  const intro: ExpandedRoot = { type: "root", children: [{ type: "paragraph", origin, children: [{ type: "text", value: "Intro", origin }] }] };
  /** A strict component in the page, which clicks the page's paragraph once it mounts: the frame's reader, as it were. */
  const clicker: HostComponent = { name: "clicker", language: "js", code: "export default function mount() { setTimeout(() => document.querySelector('p').click(), 100); }", trust: { level: "strict" } };

  for (const mode of MODES) {
    it(`gives the boxes of what a source offset drew, in the host's viewport, and none for an offset nothing came from (${mode} mode)`, async () => {
      const { area, view, events, until } = open(mode, []);
      view.render(intro);
      await until(() => events.rendered.length > 0);
      const [box, ...more] = await view.rectsAt(2);
      expect(more).toEqual([]);
      const around = (mode === "host" ? area.querySelector("p") : area.querySelector("iframe"))?.getBoundingClientRect();
      expect(box && around && box.top >= around.top && box.left >= around.left && box.width > 0).toBe(true);
      if (mode === "host") expect(box?.toJSON()).toEqual(around?.toJSON());
      expect(await view.rectsAt(40)).toEqual([]);
    });
  }

  it("reveals what a source offset drew: scrolls to it and marks it a while (host mode)", async () => {
    const { area, view, events, until } = open("host", []);
    view.render(intro);
    await until(() => events.rendered.length > 0);
    view.reveal(2);
    await expect.poll(() => area.querySelector("p")?.classList.contains("compmd-revealed")).toBe(true);
  });

  it("scrolls to the block that holds a line, without marking it (host mode)", async () => {
    const { area, view, events, until } = open("host", []);
    view.render(intro);
    await until(() => events.rendered.length > 0);
    const paragraph = area.querySelector("p");
    const scrolled = paragraph ? vi.spyOn(paragraph, "scrollIntoView") : undefined;
    view.scrollToLine(origin.start.line);
    await expect.poll(() => scrolled?.mock.calls.length).toBe(1);
    expect(paragraph?.classList.contains("compmd-revealed")).toBe(false);
  });

  it("reports the source of what the reader clicks once the host listens, and not before (host mode)", async () => {
    const { area, view, events, until } = open("host", []);
    view.render(intro);
    await until(() => events.rendered.length > 0);
    const pointed: ViewEvents["pointed"][] = [];
    area.querySelector("p")?.click();
    view.on("pointed", (event) => pointed.push(event));
    area.querySelector("p")?.click();
    expect(pointed).toEqual([{ source: { start: origin.start, end: origin.end } }]);
  });

  it("reports the source of what is clicked in the page's frame, once the host listens (frame mode)", async () => {
    const { view } = open("frame", [clicker]);
    const pointed: ViewEvents["pointed"][] = [];
    view.on("pointed", (event) => pointed.push(event));
    view.render({ type: "root", children: [...intro.children, { type: "componentLeaf", name: "clicker", params: [], fallback: [] }] });
    await expect.poll(() => pointed, { timeout: 5000 }).toEqual([{ source: { start: origin.start, end: origin.end } }]);
  });
});

describe("where each line is", () => {
  /** `"# Title\n\nOne\ntwo\n\n```js\nlet a;\nlet b;\n```"`: the heading on line 1, the paragraph on 3 and 4, the code on 7 and 8. */
  const point = (line: number, offset: number) => ({ line, column: 1, offset });
  const range = (from: [number, number], to: [number, number]) => ({ start: point(...from), end: point(...to), occurrence: 0 });
  const lined: ExpandedRoot = {
    type: "root",
    children: [
      { type: "heading", depth: 1, origin: range([1, 0], [1, 7]), children: [{ type: "text", value: "Title", origin: range([1, 2], [1, 7]) }] },
      { type: "paragraph", origin: range([3, 9], [4, 16]), children: [{ type: "text", value: "One\ntwo", origin: range([3, 9], [4, 16]) }] },
      { type: "code", lang: "js", meta: null, value: "let a;\nlet b;", origin: range([6, 18], [9, 42]) },
    ],
  };

  for (const mode of MODES) {
    it(`gives each line that draws something its boxes in the container, in line order, once the page says it moved (${mode} mode)`, async () => {
      const { area, view, events, until } = open(mode, []);
      view.render(lined);
      await until(() => events.layout.length > 0);
      const lines = [];
      for await (const line of view.lines()) lines.push(line);
      expect(lines.map(({ line }) => line)).toEqual([1, 3, 4, 7, 8]);
      const tops = lines.map(({ rects: [first] }) => first?.y ?? -1);
      // Lines 3 and 4 may share a visual line: a soft line break shows as a space.
      expect(tops.every((top, i) => top >= 0 && top <= area.clientHeight && (i === 0 || top >= (tops[i - 1] ?? 0)))).toBe(true);
      expect(tops[3]).toBeGreaterThan(tops[2] ?? 0);
      expect(lines.every(({ rects }) => rects.every(({ width, height }) => width > 0 && height > 0))).toBe(true);
    });
  }

  for (const mode of MODES) {
    it(`sizes a code block's lines by their line in the text, so the lines after them move down (${mode} mode)`, async () => {
      const { view, events, until } = open(mode, []);
      // "```js\na\nb\nc\n```": the block from line 1 to line 5, its code on lines 2 to 4.
      view.render({ type: "root", children: [{ type: "code", lang: "js", meta: null, value: "a\nb\nc", origin: range([1, 0], [5, 17]) }] });
      await until(() => events.layout.length > 0);
      const tops = async () => {
        const found = new Map<number, number>();
        for await (const { line, rects: [first] } of view.lines()) found.set(line, first?.y ?? 0);
        return found;
      };
      const before = await tops();
      const gap = (at: Map<number, number>) => (at.get(3) ?? 0) - (at.get(2) ?? 0);
      expect(gap(before)).toBeLessThan(30);
      view.lineHeights(new Map([[2, 60]]));
      await expect.poll(async () => gap(await tops()), { timeout: 5000 }).toBeGreaterThanOrEqual(59);
      view.lineHeights(new Map());
      await expect.poll(async () => gap(await tops()), { timeout: 5000 }).toBeLessThan(30);
    });
  }

  // In host mode, where the test can look into the page. A host that wraps long lines, as a diff's two sides do.
  it("draws a code block's lines an element each, numbered, which copy as the code and keep their boxes, a wrapped line's several (host mode)", async () => {
    const long = `let wrapped = ${Array.from({ length: 24 }, (_, i) => `word${String(i)}`).join(" + ")};`;
    const value = `let a;\n\n${long}`;
    const wrapping = document.head.appendChild(Object.assign(document.createElement("style"), { textContent: "pre { white-space: pre-wrap; }" }));
    try {
      const { area, view, events, until } = open("host", []);
      area.style.width = "240px";
      // "```js\nlet a;\n\n<long>\n```": the block from line 1 to line 5, its code on lines 2 to 4.
      view.render({ type: "root", children: [{ type: "code", lang: "js", meta: null, value, origin: range([1, 0], [5, 30 + long.length]) }] });
      await until(() => events.layout.length > 0);
      const pre = area.querySelector("pre");
      const elements = [...(pre?.querySelectorAll<HTMLElement>("code > .compmd-line") ?? [])];
      expect(elements.map((line) => line.dataset.line)).toEqual(["2", "3", "4"]);
      // Each line break is in its line's element, so none makes a line of its own: the lines' heights are the block's.
      const heights = elements.map((line) => line.getBoundingClientRect().height);
      expect(heights[1]).toBeGreaterThan(0);
      expect(Math.abs(heights.reduce((sum, height) => sum + height, 0) - (pre?.getBoundingClientRect().height ?? 0))).toBeLessThan(1);
      const selection = getSelection();
      if (pre) selection?.selectAllChildren(pre);
      expect(selection?.toString()).toBe(value);
      selection?.removeAllRanges();
      const lines = [];
      for await (const line of view.lines()) lines.push(line);
      expect(lines.map(({ line }) => line)).toEqual([2, 3, 4]);
      expect(lines[2]?.rects.length).toBeGreaterThan(1);
    } finally {
      wrapping.remove();
    }
  });
});

describe("when the page has settled", () => {
  /** `label`, but drawing a 120px block `ms` after it mounts, as a diagram drawn asynchronously does, and saying so with `busy`. */
  const late = (ms: number): HostComponent => ({
    name: "label",
    language: "js",
    code: `export default function mount(target, { busy }) {
  busy(new Promise((done) => setTimeout(() => {
    target.append(Object.assign(document.createElement("div"), { className: "late", style: "height: 120px" }));
    done();
  }, ${String(ms)})));
}`,
    trust: { level: "strict" },
  });

  for (const mode of MODES) {
    it(`settles only once a component that draws late has drawn and its frame is sized, with the container marked (${mode} mode)`, async () => {
      const { area, view } = open(mode, [late(400)]);
      const started = performance.now();
      view.render(page("one"));
      await view.settled();
      expect(performance.now() - started).toBeGreaterThanOrEqual(400);
      expect(area.hasAttribute("data-compmd-settled")).toBe(true);
      // In frame mode the use is in the page's frame, another origin's, which the test can't look into.
      if (mode === "host") expect(area.querySelector("iframe")?.getBoundingClientRect().height).toBe(120);
    });
  }

  it("settles again after a render, and not before what it drew has drawn (host mode)", async () => {
    const { area, view, events } = open("host", [late(300)]);
    view.render(page("one"));
    await view.settled();
    const settledBefore = events.settled.length;
    view.render({ type: "root", children: [use("one"), use("two")], inputs: RESULT });
    expect(area.hasAttribute("data-compmd-settled"), "a render unsettles it").toBe(false);
    await view.settled();
    expect(events.settled.length).toBeGreaterThan(settledBefore);
    expect([...area.querySelectorAll("iframe")].map((frame) => frame.getBoundingClientRect().height)).toEqual([120, 120]);
  });
});

describe("the compile frame", () => {
  it("is never made for plain JavaScript, which compiles to itself", async () => {
    const { view, until, values } = open("host");
    view.render(page("one"));
    await until(() => values().includes("one"));
    expect(document.querySelector('iframe[title="compile"]')).toBeNull();
  });

  it("stays hidden whatever the host's page styles iframes with", async () => {
    const style = document.head.appendChild(Object.assign(document.createElement("style"), { textContent: "iframe { display: block; height: 100%; }" }));
    try {
      // TypeScript, which the compile frame compiles.
      const { view, until, values } = open("host", [{ ...label(), language: "ts" }]);
      view.render(page("one"));
      await until(() => values().includes("one"));
      const compiler = document.querySelector<HTMLIFrameElement>('iframe[title="compile"]');
      expect(compiler).not.toBeNull();
      expect(compiler && getComputedStyle(compiler).display).toBe("none");
    } finally {
      style.remove();
    }
  });
});

describe("destroy", () => {
  it("removes the page, its frames and the compile frame, and reports nothing after", async () => {
    const { area, view, events, until, values } = open("host");
    view.render(page("one"));
    await until(() => values().includes("one"));
    view.destroy();
    views.splice(views.indexOf(view), 1);
    expect(area.querySelectorAll("iframe")).toHaveLength(0);
    expect(document.querySelectorAll('iframe[title="compile"]')).toHaveLength(0);
    const reported = events.set.length + events.error.length;
    await pause(300);
    expect(events.set.length + events.error.length).toBe(reported);
  });
});

// WebKit runs these frames in the page's own process, so a frame that spins freezes the test page too.
const webkit = !navigator.userAgent.includes("Chrome");

/** How long the view waits for a frame to answer, in these tests: the frame spins for well over it. */
const HANG_TIMEOUT = 600;

describe("a page frame that hangs", () => {
  it.skipIf(webkit)("is reported as code that threw (W118), once it hasn't answered within `timeout` (frame mode)", async () => {
    const spinner: HostComponent = { name: "label", language: "js", code: probeCode("async () => { setTimeout(() => { for (const end = Date.now() + 2500; Date.now() < end; ) {} }, 200); return 'started'; }"), trust: { level: "strict" } };
    const { view, events, until } = open("frame", [spinner], { timeout: HANG_TIMEOUT });
    view.render(page("one"));
    await until(() => events.error.some(({ message }) => message === "the page's frame stopped answering"));
    expect(events.error.find(({ message }) => message === "the page's frame stopped answering")).toEqual({ component: "", reason: "threw", code: "W118", message: "the page's frame stopped answering" });
  });

  it.skipIf(webkit)("doesn't keep the page from settling: stopped, it counts as settled (frame mode)", async () => {
    const spinner: HostComponent = { name: "label", language: "js", code: "export default function mount() { setTimeout(() => { for (const end = Date.now() + 2500; Date.now() < end; ) {} }, 0); }", trust: { level: "strict" } };
    const { view, events, until } = open("frame", [spinner], { timeout: HANG_TIMEOUT });
    view.render(page("one"));
    await until(() => events.error.some(({ message }) => message === "the page's frame stopped answering"));
    await view.settled();
    expect(events.settled.length).toBeGreaterThan(0);
  });
});
