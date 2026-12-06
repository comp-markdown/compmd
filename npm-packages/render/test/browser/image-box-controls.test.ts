// An image box's controls (spec §9.2, docs/box-controls.md decision 3): the box around one image has zoom and expand,
// written into the expanded tree, its buttons named for the image's alt text; it lays out as without them at its
// starting zoom; a plain image has none. A 2:1 drawing in a column 400 pixels wide throughout.
import { afterEach, describe, expect, it, vi } from "vitest";
import { page as browser, userEvent } from "vitest/browser";
import { createPage } from "../../src/page.ts";
import type { ExpandedNode } from "../../src/tree.ts";

const COLUMN = 400;
const PHOTO = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"><rect width="400" height="200" fill="teal"/></svg>')}`;

const image: ExpandedNode = { type: "image", url: "quay.svg", alt: "Boats at the quay", title: null };
const paragraph: ExpandedNode = { type: "paragraph", children: [image] };

/** A box around the photo, with the controls the expanded tree gives it: an image box's default, or none. */
const imageBox = (controls: string[]): ExpandedNode => ({
  type: "componentContainer",
  name: "box",
  params: [{ key: "controls", breakpoint: null, value: controls }],
  children: [paragraph],
});

let root: HTMLElement | undefined;
afterEach(() => {
  root?.remove();
  root = undefined;
});

/** A page `COLUMN` pixels wide holding `blocks`, once its images have loaded. */
async function draw(blocks: ExpandedNode[]): Promise<HTMLElement> {
  root?.remove();
  const main = document.body.appendChild(document.createElement("main"));
  root = main;
  main.style.cssText = `width: ${String(COLUMN)}px; font: 16px/1.5 sans-serif`;
  createPage(main, { images: () => Promise.resolve(PHOTO) }).render({ type: "root", children: blocks });
  await vi.waitFor(() => {
    if (![...main.querySelectorAll("img")].every((img) => img.complete)) throw new Error("not loaded yet");
  });
  return main;
}

type Rect = [left: number, top: number, width: number, height: number];

/** `element`'s rectangle from the column's top left corner, in whole CSS pixels. */
function rectOf(element: Element): Rect {
  const [outer, rect] = [root!.getBoundingClientRect(), element.getBoundingClientRect()];
  return [rect.left - outer.left, rect.top - outer.top, rect.width, rect.height].map(Math.round) as Rect;
}

/** The box's rectangle and its image's. */
const layoutOf = (page: HTMLElement) => ({ box: rectOf(page.querySelector(".compmd-box")!), image: rectOf(page.querySelector("img")!) });

const button = (page: HTMLElement, name: string) => [...page.querySelectorAll<HTMLButtonElement>(".compmd-toolbar button")].find((found) => found.getAttribute("aria-label")?.startsWith(name)) as HTMLButtonElement;

describe("an image box's controls", () => {
  it("names its buttons for the image's alt text", async () => {
    const page = await draw([imageBox(["zoom", "expand"])]);
    await expect.element(browser.getByRole("button", { name: "Zoom in on Boats at the quay" })).toBeInTheDocument();
    await expect.element(browser.getByRole("button", { name: "Expand Boats at the quay" })).toBeInTheDocument();
    expect(page.querySelector(".compmd-image-box img")).not.toBeNull();
  });

  it("lays out as without them at its starting zoom: the same box, the same image", async () => {
    const plain = await draw([imageBox([])]);
    const without = { box: [0, 0, COLUMN, 200], image: [0, 0, COLUMN, 200] };
    await expect.poll(() => layoutOf(plain)).toEqual(without);
    const page = await draw([imageBox(["zoom", "expand"])]);
    await expect.poll(() => page.querySelectorAll(".compmd-has-controls").length).toBe(1);
    // The view measures the image at the next frame.
    await expect.poll(() => layoutOf(page)).toEqual(without);
  });

  it("zooms the photo, the box keeping its width and scrolling it", async () => {
    const page = await draw([imageBox(["zoom", "expand"])]);
    await expect.poll(() => layoutOf(page).image).toEqual([0, 0, COLUMN, 200]);
    await userEvent.click(button(page, "Zoom in"));
    await expect.poll(() => layoutOf(page).image.slice(2)).toEqual([COLUMN * 1.25, 200 * 1.25]);
    expect(layoutOf(page).box[2]).toBe(COLUMN);
    expect(page.querySelector(".compmd-view")!.scrollWidth).toBe(COLUMN * 1.25);
  });

  it("expands the photo over the whole window, and puts it back", async () => {
    const page = await draw([imageBox(["zoom", "expand"])]);
    const box = page.querySelector<HTMLElement>(".compmd-has-controls")!;
    await userEvent.click(button(page, "Expand"));
    expect(box.matches(":popover-open")).toBe(true);
    const shown = box.getBoundingClientRect();
    expect([shown.left, shown.top, shown.width, shown.height]).toEqual([0, 0, window.innerWidth, window.innerHeight]);
    await userEvent.click(button(page, "Close Boats at the quay"));
    expect(box.matches(":popover-open")).toBe(false);
  });

  it("isn't there for a plain image, which has no box", async () => {
    const page = await draw([paragraph]);
    expect(page.querySelector("img")).not.toBeNull();
    expect(page.querySelector(".compmd-toolbar")).toBeNull();
    expect(page.querySelector(".compmd-has-controls")).toBeNull();
  });
});
