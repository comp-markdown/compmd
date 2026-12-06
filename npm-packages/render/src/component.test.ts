// The component layer on its own, as an editor's widget uses it: the caller renders the slots and the fallback.
import { describe, expect, it, vi } from "vitest";
import { mountComponent } from "./component.ts";
import type { Mount } from "./contract.ts";
import { Stylesheet } from "./styles.ts";
import type { ExpandedComponent } from "./tree.ts";

const node = (rows: number[], padding = "m"): ExpandedComponent => ({
  type: "componentLeaf",
  name: "chart",
  params: [
    { key: "rows", breakpoint: null, value: rows },
    { key: "padding", breakpoint: null, value: padding },
  ],
  fallback: [],
});

function setup(mount: Mount | undefined) {
  const widget = document.createElement("div");
  const stylesheet = new Stylesheet(document);
  const fallback = { text: "Sales chart", element: Object.assign(document.createElement("span"), { textContent: "Sales chart" }) };
  const onError = vi.fn();
  const handle = mountComponent(widget, node([1]), { mount, slots: { default: [] }, fallback, headingLevel: 2, onSet: () => undefined, onError, stylesheet });
  stylesheet.flush();
  return { widget, stylesheet, handle, onError };
}

describe("mountComponent", () => {
  it("mounts the component in a new box at the end of its target, its box styled by the common params", () => {
    const mount = vi.fn<Mount>(() => undefined);
    const { widget, stylesheet, handle } = setup(mount);
    expect(widget.lastElementChild).toBe(handle.element);
    expect(mount.mock.calls[0]?.[1]).toMatchObject({ params: { rows: [1] }, slots: { default: [] }, headingLevel: 2 });
    const name = [...handle.element.classList].find((c) => c.startsWith("compmd-b"));
    expect(stylesheet.text).toContain(`.${String(name)} { padding: var(--compmd-space-m, 1rem); }`);
    stylesheet.remove();
  });

  it("updates the component and its box, and destroys both", () => {
    const update = vi.fn();
    const destroy = vi.fn();
    const { widget, stylesheet, handle } = setup(() => ({ update, destroy }));
    handle.update(node([1, 2], "l"), { slots: {} });
    stylesheet.flush();
    expect(update).toHaveBeenCalledWith({ rows: [1, 2] }, {});
    expect(stylesheet.text).toContain("var(--compmd-space-l, 2rem)");
    handle.destroy();
    expect(destroy).toHaveBeenCalled();
    expect(widget.children).toHaveLength(0);
    stylesheet.remove();
  });

  it("says, by its use, when a component that failed draws again, and only then", () => {
    const widget = document.createElement("div");
    const stylesheet = new Stylesheet(document);
    const fallback = { text: "Sales chart", element: document.createElement("span") };
    const onError = vi.fn();
    const onRecovered = vi.fn();
    let fail: (message: string) => void = () => undefined;
    const handle = mountComponent(widget, node([1]), {
      mount: (_target, context) => {
        fail = context.fail;
        return { update: () => undefined };
      },
      slots: {},
      fallback,
      headingLevel: 2,
      onSet: () => undefined,
      onError,
      onRecovered,
      stylesheet,
    });
    handle.update(node([2]), { slots: {} });
    expect(onRecovered).not.toHaveBeenCalled();
    fail("can't read the rows");
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ component: "chart", use: handle.use, reason: "threw" }));
    handle.update(node([3]), { slots: {} });
    expect(onRecovered).toHaveBeenCalledWith({ component: "chart", use: handle.use });
    handle.update(node([4]), { slots: {} });
    expect(onRecovered).toHaveBeenCalledTimes(1);
    stylesheet.remove();
  });

  it("gives each use an id of its own", () => {
    const first = setup(() => undefined);
    const second = setup(() => undefined);
    expect(first.handle.use).not.toBe(second.handle.use);
    first.stylesheet.remove();
    second.stylesheet.remove();
  });

  it("shows the fallback when the component throws, and reports it", () => {
    const { handle, onError, stylesheet } = setup(() => {
      throw new Error("boom");
    });
    expect(handle.failed).toBe(true);
    expect(handle.element.textContent).toBe("Sales chart");
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ component: "chart", reason: "threw" }));
    stylesheet.remove();
  });

  it("shows the fallback when there is no component", () => {
    const { handle, onError, stylesheet } = setup(undefined);
    expect(handle.element.textContent).toBe("Sales chart");
    expect(onError).toHaveBeenCalledWith({ component: "chart", use: handle.use, reason: "missing" });
    stylesheet.remove();
  });
});

describe("a component that fails", () => {
  /** A chart that draws its rows, and fails later on an empty list, as an asynchronous parse does. */
  const chart: Mount = (target, { params, fail }) => {
    const draw = (rows: unknown) => {
      if (Array.isArray(rows) && rows.length === 0) queueMicrotask(() => { fail("no rows to draw"); });
      target.textContent = `drawn ${JSON.stringify(rows)}`;
    };
    draw(params.rows);
    return { update: (next) => { draw(next.rows); } };
  };

  it("shows its fallback, with W118's message, until its next update draws again", async () => {
    const { handle, onError, stylesheet } = setup(chart);
    handle.update(node([]), { slots: {} });
    await Promise.resolve();
    expect(handle.element.textContent).toBe("Sales chart");
    expect(handle.failed).toBe(false);
    expect(onError).toHaveBeenCalledWith({ component: "chart", use: handle.use, reason: "threw", error: new Error("no rows to draw") });
    handle.update(node([3]), { slots: {} });
    expect(handle.element.textContent).toBe("drawn [3]");
    stylesheet.remove();
  });

  it("is updated again after it threw while updating", () => {
    let throws = true;
    const update = vi.fn(() => {
      if (throws) throw new Error("bad rows");
    });
    const { handle, onError, stylesheet } = setup(() => ({ update }));
    handle.update(node([2]), { slots: {} });
    expect(handle.element.textContent).toBe("Sales chart");
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ reason: "threw", error: new Error("bad rows") }));
    throws = false;
    handle.update(node([3]), { slots: {} });
    expect(update).toHaveBeenCalledTimes(2);
    expect(handle.element.textContent).toBe("");
    stylesheet.remove();
  });

  it("is never updated after it threw while mounting", () => {
    const update = vi.fn();
    const { handle, stylesheet } = setup((_, { params }) => {
      if (Array.isArray(params.rows)) throw new Error("boom");
      return { update };
    });
    handle.update(node([2]), { slots: {} });
    handle.scheme("dark");
    expect(update).not.toHaveBeenCalled();
    expect(handle.failed).toBe(true);
    stylesheet.remove();
  });

  it("is ignored once the component is destroyed", async () => {
    const { handle, onError, stylesheet } = setup(chart);
    handle.update(node([]), { slots: {} });
    handle.destroy();
    await Promise.resolve();
    expect(onError).not.toHaveBeenCalled();
    stylesheet.remove();
  });
});

describe("the colour scheme", () => {
  it("is light unless the caller gives one, and a change updates the component with the same params", () => {
    const schemes: string[] = [];
    const { handle, stylesheet } = setup((_, context) => {
      schemes.push(context.scheme);
      return { update: (params) => { schemes.push(`${context.scheme} ${JSON.stringify(params.rows)}`); } };
    });
    handle.scheme("dark");
    handle.scheme("dark");
    expect(schemes).toEqual(["light", "dark [1]"]);
    stylesheet.remove();
  });

  it("draws a failed component again", () => {
    const draws: string[] = [];
    const { handle, stylesheet } = setup((target, { fail }) => {
      fail("not yet");
      return {
        update: () => {
          draws.push("update");
          target.textContent = "drawn";
        },
      };
    });
    expect(handle.element.textContent).toBe("Sales chart");
    handle.scheme("dark");
    expect(draws).toEqual(["update"]);
    expect(handle.element.textContent).toBe("drawn");
    stylesheet.remove();
  });
});

describe("a box with controls (spec §9.2)", () => {
  const withControls = (value: unknown, type: ExpandedComponent["type"] = "componentLeaf"): ExpandedComponent => ({ ...node([1]), type, params: [...node([1]).params, { key: "controls", breakpoint: null, value }] });

  function mounted(next: ExpandedComponent, mount: Mount) {
    const widget = document.createElement("div");
    const stylesheet = new Stylesheet(document);
    const fallback = { text: "Sales chart", element: Object.assign(document.createElement("span"), { textContent: "Sales chart" }) };
    const handle = mountComponent(widget, next, { mount, slots: {}, fallback, headingLevel: 2, onSet: () => undefined, stylesheet });
    return { handle, stylesheet };
  }

  it("draws the component and its fallback in the inside the controls hold, named by the fallback's text", () => {
    const targets: Element[] = [];
    const { handle, stylesheet } = mounted(withControls(["zoom", "expand"]), (target, { fail, params }) => {
      targets.push(target);
      expect(params).toEqual({ rows: [1] });
      fail("not yet");
    });
    expect(targets).toEqual([handle.target]);
    expect(handle.target).not.toBe(handle.element);
    expect(handle.element.contains(handle.target)).toBe(true);
    expect(handle.target.textContent).toBe("Sales chart");
    expect(handle.element.querySelector("button")?.getAttribute("aria-label")).toBe("Zoom in on Sales chart");
    handle.update(withControls([]), { slots: {} });
    expect(handle.element.querySelector<HTMLElement>(".compmd-toolbar")?.hidden).toBe(true);
    handle.destroy();
    stylesheet.remove();
  });

  it("is the box itself without controls, and for an inline box, which never has them", () => {
    const { handle, stylesheet } = mounted(node([1]), () => undefined);
    expect(handle.target).toBe(handle.element);
    const inline = mounted(withControls(["zoom"], "componentInline"), () => undefined);
    expect(inline.handle.target).toBe(inline.handle.element);
    stylesheet.remove();
    inline.stylesheet.remove();
  });

  it("names a container's controls for the drawing, not its content", () => {
    const { handle, stylesheet } = mounted(withControls(["expand"], "componentContainer"), () => undefined);
    expect(handle.element.querySelector("button:not([hidden])")?.getAttribute("aria-label")).toBe("Expand the drawing");
    stylesheet.remove();
  });
});

describe("the fit (spec §7.4)", () => {
  const fitted = (fit: string, position: string): ExpandedComponent => ({
    ...node([1]),
    params: [...node([1]).params, { key: "object-fit", breakpoint: null, value: fit }, { key: "object-position", breakpoint: null, value: position }],
  });

  it("is the box's object-fit and object-position, never the component's params, and a change updates it", () => {
    const fits: string[] = [];
    const { handle, stylesheet } = setup((_, context) => {
      fits.push(JSON.stringify(context.fit));
      return { update: (params) => fits.push(`${JSON.stringify(context.fit)} ${Object.keys(params).join()}`) };
    });
    handle.update(fitted("cover", "end start"), { slots: {} });
    expect(fits).toEqual([JSON.stringify({ mode: "contain", x: 0.5, y: 0.5, sized: false }), `${JSON.stringify({ mode: "cover", x: 0, y: 1, sized: false })} rows`]);
    stylesheet.remove();
  });

  it("stays the same object while the box's params give the same fit", () => {
    const seen: unknown[] = [];
    const { handle, stylesheet } = setup((_, context) => ({ update: () => seen.push(context.fit) }));
    handle.update(fitted("fill", "center"), { slots: {} });
    handle.update(fitted("fill", "center center"), { slots: {} });
    expect(seen[0]).toBe(seen[1]);
    stylesheet.remove();
  });

  it("counts the inline start from the right in a right-to-left document, read where the component mounts", () => {
    const page = document.body.appendChild(Object.assign(document.createElement("div"), { dir: "rtl" }));
    const stylesheet = new Stylesheet(document);
    const fits: unknown[] = [];
    let run: () => void = () => undefined;
    mountComponent(page, fitted("contain", "start"), {
      mount: (_, context) => {
        fits.push(context.fit);
      },
      slots: {},
      fallback: { text: "", element: document.createElement("span") },
      headingLevel: 2,
      onSet: () => undefined,
      stylesheet,
      later: (mount) => (run = mount),
    });
    run();
    expect(fits).toEqual([{ mode: "contain", x: 1, y: 0, sized: false }]);
    page.remove();
    stylesheet.remove();
  });
});
