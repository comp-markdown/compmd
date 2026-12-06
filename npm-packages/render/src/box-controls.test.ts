// A box's controls in a page (docs/box-controls.md, decision 1 of the renderer's task): built around what a component
// draws, a rendered block's drawing or a `box`'s blocks, and built again when an edit adds or takes them away.
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Mount } from "./contract.ts";
import { INSIDE, TOOLBAR, VIEW } from "./control-rules.ts";
import { createPage, type Page } from "./page.ts";
import type { ExpandedComponent, ExpandedNode, ExpandedParam } from "./tree.ts";

const controls = (value: unknown): ExpandedParam => ({ key: "controls", breakpoint: null, value });

/** A Mermaid block a code renderer draws, with its default controls written in, or those given. */
const mermaid = (render?: "both", value: unknown = ["zoom", "expand"]): ExpandedNode => ({
  type: "code",
  lang: "mermaid",
  meta: null,
  value: "A --> B",
  alt: "A, then B",
  ...(render ? { render } : {}),
  component: { name: "mermaid", params: [controls(value), { key: "code", breakpoint: null, value: "A --> B" }, { key: "padding", breakpoint: null, value: "m" }] },
});

const box = (params: ExpandedParam[]): ExpandedComponent => ({
  type: "componentContainer",
  name: "box",
  params,
  children: [{ type: "paragraph", children: [{ type: "text", value: "A wide table." }] }],
});

const targets: Element[] = [];
const draw: Mount = (target) => {
  targets.push(target);
  target.textContent = "drawn";
};

let area: HTMLElement;
let page: Page;
beforeEach(() => {
  area = document.body.appendChild(document.createElement("main"));
  page = createPage(area, { components: { mermaid: draw } });
  targets.length = 0;
});
afterEach(() => {
  page.destroy();
  area.remove();
});

const render = (...children: ExpandedNode[]) => {
  page.render({ type: "root", children });
};
const names = () => [...area.querySelectorAll(`.${TOOLBAR} button:not([hidden])`)].map((button) => button.getAttribute("aria-label"));

describe("a box's controls in a page", () => {
  it("draws a rendered block in the inside they hold, named by its alt; the box keeps its params", () => {
    render(mermaid());
    const outer = area.querySelector<HTMLElement>(".compmd-component");
    const target = targets[0] as HTMLElement;
    expect(target.classList.contains(INSIDE)).toBe(true);
    expect(target.parentElement?.className).toBe(VIEW);
    expect(target.parentElement?.parentElement).toBe(outer);
    expect(target.textContent).toBe("drawn");
    expect(names()).toEqual(["Zoom in on A, then B", "Zoom out of A, then B", "Fit A, then B to the box", "Pan A, then B by dragging", "Expand A, then B"]);
    expect([...(outer?.classList ?? [])].some((name) => /^compmd-b\d+$/.test(name))).toBe(true);
  });

  it("gives a render=both block's controls to its drawing, not to the box holding its code", () => {
    render(mermaid("both"));
    const both = area.querySelector(".compmd-both");
    expect(both?.querySelector(`:scope > .${TOOLBAR}`)).toBeNull();
    expect(targets[0]?.closest(".compmd-component")?.parentElement).toBe(both);
    expect(names()).toHaveLength(5);
  });

  it("builds nothing for a block without them: the box is the target", () => {
    render(mermaid(undefined, []));
    expect(targets[0]?.classList.contains("compmd-component")).toBe(true);
    expect(area.querySelector(`.${TOOLBAR}`)).toBeNull();
  });

  it("builds the block again when an edit adds or takes them away", () => {
    render(mermaid(undefined, []));
    render(mermaid());
    expect(targets).toHaveLength(2);
    expect(targets[1]?.classList.contains(INSIDE)).toBe(true);
    render(mermaid(undefined, ["expand"]));
    expect(targets).toHaveLength(2);
    expect(names()).toEqual(["Expand A, then B"]);
    render(mermaid(undefined, []));
    expect(targets).toHaveLength(3);
    expect(area.querySelector(`.${TOOLBAR}`)).toBeNull();
  });

  it("puts a box's blocks in the inside, which takes its layout, named the drawing", () => {
    render(box([controls(["zoom", "expand"]), { key: "zoom", breakpoint: null, value: "fit" }, { key: "display", breakpoint: null, value: "grid" }, { key: "padding", breakpoint: null, value: "m" }]));
    const outer = area.querySelector<HTMLElement>(".compmd-box");
    const inside = outer?.querySelector<HTMLElement>(`.${INSIDE}`);
    expect(inside?.querySelector("p")?.textContent).toBe("A wide table.");
    expect(names()[0]).toBe("Zoom in on the drawing");
    const rules = [...document.adoptedStyleSheets].map((sheet) => [...sheet.cssRules].map((rule) => rule.cssText).join("\n")).join("\n");
    const classOf = (element: Element | null | undefined) => [...(element?.classList ?? [])].find((name) => /^compmd-b\d+$/.test(name));
    expect(rules).toMatch(new RegExp(`\\.${String(classOf(inside))} \\{ display: grid; \\}`));
    expect(rules).toMatch(new RegExp(`\\.${String(classOf(outer))} \\{ padding: var\\(--compmd-space-m, 1rem\\); \\}`));
  });

  it("names an image box's buttons for its image's alt text, and for the drawing when it has none", () => {
    const photo = (alt?: string): ExpandedComponent => ({
      ...box([controls(["zoom", "expand"])]),
      children: [{ type: "paragraph", children: [{ type: "image", url: "quay.jpg", title: null, ...(alt === undefined ? {} : { alt }) }] }],
    });
    render(photo("Boats at the quay"));
    expect(names()[0]).toBe("Zoom in on Boats at the quay");
    render(photo());
    expect(names()[0]).toBe("Zoom in on the drawing");
  });

  it("never builds them for an inline box", () => {
    render({ type: "paragraph", children: [{ type: "componentInline", name: "box", params: [controls(["zoom"])], fallback: [{ type: "text", value: "x" }] }] });
    expect(area.querySelector(`.${TOOLBAR}`)).toBeNull();
  });
});
