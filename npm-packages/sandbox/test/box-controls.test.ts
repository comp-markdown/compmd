// A framed drawing under its box's controls (docs/box-controls.md, decision 4), in host mode: zooming scales the frame
// from outside, by a transform, and the frame's document is told nothing, its size and pixel ratio the same and never
// resized; expanded, the frame isn't loaded again; the hand tool's layer lies over the frame; on paper the frame is
// its box's size. The component reports what its window is through `set`, since a test can't look into a frame.
import type { HostComponent } from "@compmd/processor";
import type { ExpandedRoot } from "@compmd/render";
import { afterEach, describe, expect, it } from "vitest";
import { commands, userEvent } from "vitest/browser";
import { createSandbox, type View } from "../src/index.ts";
import { frames } from "./harness.ts";

declare module "vitest/browser" {
  interface BrowserCommands {
    /** The page as it prints, or as it shows (`vitest.config.ts`). */
    emulateMedia: (media: "print" | "screen") => Promise<void>;
  }
}

/** The drawing's natural size, wider than the column. */
const DRAWING = { width: 1600, height: 64 };
/** Narrower than the test page, so the whole box is in sight. */
const COLUMN = 360;

/** What the frame's window is: its width, its pixel ratio and how many times it resized. */
interface FrameWindow {
  width: number;
  ratio: number;
  resizes: number;
}

/** An SVG at its natural size, as `@compmd/pack`'s `fitBox` keeps a drawing wider than its box; reports its window every 100 ms. */
const WIDE = `export default function (target, context) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 ${String(DRAWING.width)} ${String(DRAWING.height)}");
  svg.style.cssText = "display: block; width: 100%; height: 100%; min-width: ${String(DRAWING.width)}px; max-width: ${String(DRAWING.width)}px";
  target.append(svg);
  let resizes = 0;
  addEventListener("resize", () => { resizes += 1; });
  setInterval(() => context.set("result", JSON.stringify({ width: innerWidth, ratio: devicePixelRatio, resizes })), 100);
}`;

/** The wide drawing in a box with both controls, its view starting where `zoom` says, or where the default is. */
const treeOf = (zoom: "natural" | undefined): ExpandedRoot => ({
  type: "root",
  inputs: { result: { type: "string", value: "" } },
  children: [
    {
      type: "componentLeaf",
      name: "wide",
      params: [
        { key: "controls", breakpoint: null, value: ["zoom", "expand"] },
        ...(zoom === undefined ? [] : [{ key: "zoom", breakpoint: null, value: zoom }]),
        { key: "result", breakpoint: null, value: "", input: "result" },
      ],
      fallback: [{ type: "text", value: "A wide drawing" }],
    },
  ],
});

const views: View[] = [];
const areas: HTMLElement[] = [];
afterEach(async () => {
  for (const view of views.splice(0)) view.destroy();
  for (const area of areas.splice(0)) area.remove();
  await commands.emulateMedia("screen");
});

/** The wide drawing framed strict in a column `COLUMN` pixels wide, its frame laid out. */
async function frameIn(zoom: "natural" | undefined) {
  const area = document.body.appendChild(document.createElement("div"));
  area.style.width = `${String(COLUMN)}px`;
  areas.push(area);
  const host: HostComponent[] = [{ name: "wide", language: "js", code: WIDE, trust: { level: "strict" } }];
  const view = createSandbox({ base: frames, page: "host" }).open(area, { components: host });
  views.push(view);
  let reported: FrameWindow | undefined;
  view.on("set", ({ value }) => (reported = JSON.parse(value as string) as FrameWindow));
  view.render(treeOf(zoom));
  await expect.poll(() => reported, { timeout: 20_000 }).toMatchObject({ ratio: 1 });
  const iframe = area.querySelector<HTMLIFrameElement>("iframe.compmd-frame") as HTMLIFrameElement;
  const viewport = area.querySelector<HTMLElement>(".compmd-view") as HTMLElement;
  return { area, iframe, viewport, frameWindow: () => reported as FrameWindow };
}

/** The wide drawing at `zoom=natural`, once its frame has reported its natural width. */
async function open() {
  const { area, iframe, viewport, frameWindow } = await frameIn("natural");
  await expect.poll(() => frameWindow()).toMatchObject({ width: DRAWING.width });
  await expect.poll(() => viewport.scrollWidth).toBe(DRAWING.width);
  // What the frame says from here on is after it was laid out.
  await afterReports();
  let loads = 0;
  iframe.addEventListener("load", () => (loads += 1));
  const button = (name: string) => area.querySelector<HTMLButtonElement>(`.compmd-toolbar button[aria-label^="${name}"]`) as HTMLButtonElement;
  return { area, iframe, viewport, button, frameWindow, loads: () => loads };
}

/** Until the frame has reported twice more, so what it says is after what the test did. */
const afterReports = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 300);
  });

/** `element`'s shown width, in whole CSS pixels. */
const shownWidth = (element: Element) => Math.round(element.getBoundingClientRect().width);

describe("a framed drawing under its box's controls", () => {
  it("starts fitted to its box by default", async () => {
    const { iframe, viewport } = await frameIn(undefined);
    await expect.poll(() => shownWidth(iframe)).toBe(viewport.clientWidth);
    expect(viewport.scrollWidth).toBe(viewport.clientWidth);
  });

  it("keeps its natural width once its column narrows, though its frame was as wide as the column", async () => {
    const { area, iframe, viewport } = await frameIn("natural");
    area.style.width = `${String(DRAWING.width * 2)}px`;
    await expect.poll(() => shownWidth(iframe)).toBe(DRAWING.width * 2);
    // A change in the drawing as the column narrows has the view measure at the next frame, before the page's
    // observer of the sizer narrows the frame: the frame is still as wide as the column was.
    area.style.width = `${String(COLUMN)}px`;
    area.querySelector(".compmd-inside")?.append(document.createElement("template"));
    await expect.poll(() => viewport.scrollWidth).toBe(DRAWING.width);
    expect(shownWidth(iframe)).toBe(DRAWING.width);
  });

  it("is zoomed by a transform on its frame, its document told nothing", async () => {
    const { iframe, viewport, button, frameWindow } = await open();
    const before = frameWindow();
    await userEvent.click(button("Zoom in"));
    await expect.poll(() => viewport.scrollWidth).toBe(DRAWING.width * 1.25);
    expect(shownWidth(iframe)).toBe(DRAWING.width * 1.25);
    expect(viewport.scrollHeight).toBe(DRAWING.height * 1.25);
    await userEvent.click(button("Fit"));
    await expect.poll(() => shownWidth(iframe)).toBe(viewport.clientWidth);
    await afterReports();
    expect(frameWindow()).toEqual(before);
  });

  it("is shown over the window without its frame loading again, its zoom still not told", async () => {
    const { iframe, viewport, button, frameWindow, loads } = await open();
    // The box is the window's height there, and its frame with it: that resizes the frame, as any box's height would.
    const { width, ratio } = frameWindow();
    await userEvent.click(button("Expand"));
    // The drawing fits the window's width.
    await expect.poll(() => shownWidth(iframe)).toBe(viewport.clientWidth);
    await userEvent.click(button("Zoom in"));
    await userEvent.keyboard("{Escape}");
    await expect.poll(() => shownWidth(iframe)).toBe(DRAWING.width);
    await afterReports();
    expect(loads()).toBe(0);
    expect(frameWindow()).toMatchObject({ width, ratio });
  });

  it("is covered by the hand tool's layer while it is on", async () => {
    const { area, iframe, button } = await open();
    await userEvent.click(button("Pan"));
    const shown = iframe.getBoundingClientRect();
    expect(document.elementFromPoint(shown.left + COLUMN / 2, shown.top + shown.height / 2)).toBe(area.querySelector(".compmd-hand"));
  });

  it("is its box's size on paper, wherever the reader zoomed it", async () => {
    const { area, iframe, button } = await open();
    await userEvent.click(button("Zoom in"));
    await commands.emulateMedia("print");
    const sizer = area.querySelector(".compmd-sizer") as HTMLElement;
    await expect.poll(() => shownWidth(iframe)).toBe(COLUMN);
    expect(shownWidth(sizer)).toBe(COLUMN);
    // And back on screen, at the scale the reader left it at.
    await commands.emulateMedia("screen");
    await expect.poll(() => shownWidth(iframe)).toBe(DRAWING.width * 1.25);
  });
});
