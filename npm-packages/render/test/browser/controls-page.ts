// What the browser tests of a box's controls share: a page with a drawing twice as wide as its column, in a box with
// controls, and the commands of `vitest.config.ts`.
import type { Mount } from "../../src/contract.ts";
import { createPage, type Page } from "../../src/page.ts";
import type { ExpandedNode } from "../../src/tree.ts";

declare module "vitest/browser" {
  interface BrowserCommands {
    /** The page as it prints, or as it shows (`vitest.config.ts`). */
    emulateMedia: (media: "print" | "screen") => Promise<void>;
    /** A drag with the mouse from the middle of what `selector` finds, by `dx` and `dy` (`vitest.config.ts`). */
    drag: (selector: string, dx: number, dy: number) => Promise<void>;
    /** One turn of the wheel by `dx` and `dy`, over the middle of what `selector` finds (`vitest.config.ts`). */
    wheel: (selector: string, dx: number, dy: number) => Promise<void>;
  }
}

/** The column's width; the drawing is twice as wide, and a fifth as tall as it is wide. */
export const COLUMN = 400;
export const DRAWING = { width: 800, height: 160 };

/** Draws as a pack's renderer does: a drawing of a size of its own, in an element as wide as the box that scrolls it. */
export const mermaid: Mount = (target) => {
  const scroller = document.createElement("div");
  scroller.style.cssText = "width: 100%; overflow-x: auto";
  const drawing = scroller.appendChild(document.createElement("div"));
  drawing.className = "drawing";
  drawing.style.cssText = `width: ${String(DRAWING.width)}px; height: ${String(DRAWING.height)}px; background: linear-gradient(90deg, teal, gold)`;
  drawing.innerHTML = `<a href="#mooring">Mooring 4</a>`;
  target.replaceChildren(scroller);
};

/**
 * A Mermaid block a code renderer draws, its controls those given, `zoom` where it starts: at its natural size, where
 * the view scrolls it, unless a test says otherwise; `null` leaves `zoom` out, so it starts where the default is.
 */
export const diagram = (controls: string[] = ["zoom", "expand"], zoom: "fit" | "natural" | null = "natural"): ExpandedNode => ({
  type: "code",
  lang: "mermaid",
  meta: null,
  value: "A --> B",
  alt: "A, then B",
  component: {
    name: "mermaid",
    params: [
      { key: "controls", breakpoint: null, value: controls },
      ...(zoom === null ? [] : [{ key: "zoom", breakpoint: null, value: zoom }]),
      { key: "code", breakpoint: null, value: "A --> B" },
      { key: "border", breakpoint: null, value: "1px solid gray" },
    ],
  },
});

/**
 * A page `COLUMN` pixels wide holding a button, then `blocks`, at the end of `parent`: its root, its box and its parts.
 * `mount` draws the `mermaid` blocks.
 */
export function controlsPage(blocks: ExpandedNode[], parent: HTMLElement = document.body, mount: Mount = mermaid) {
  const root = parent.appendChild(document.createElement("main"));
  root.style.cssText = `width: ${String(COLUMN)}px; font: 16px/1.5 sans-serif`;
  const before = root.appendChild(document.createElement("button"));
  before.textContent = "Before";
  const area = root.appendChild(document.createElement("div"));
  const page: Page = createPage(area, { components: { mermaid: mount } });
  page.render({ type: "root", children: blocks });
  const box = area.querySelector<HTMLElement>(".compmd-has-controls") as HTMLElement;
  const part = (selector: string) => box.querySelector<HTMLElement>(selector) as HTMLElement;
  return {
    root,
    page,
    before,
    box,
    view: part(".compmd-view"),
    inside: part(".compmd-inside"),
    toolbar: part(".compmd-toolbar"),
    hand: part(".compmd-hand"),
    status: part(".compmd-status"),
    button: (name: string) => [...box.querySelectorAll<HTMLButtonElement>(".compmd-toolbar button")].find((button) => button.getAttribute("aria-label")?.startsWith(name)) as HTMLButtonElement,
    destroy: () => {
      page.destroy();
      root.remove();
    },
  };
}

/** The drawing's width as it shows, in CSS pixels of the page. */
export const shownWidth = (box: HTMLElement): number => (box.querySelector(".drawing") as HTMLElement).getBoundingClientRect().width;
