// The component in happy-dom: the two images from `blob:` URLs, the after one clipped at the divider, the range that
// moves it, the URLs revoked when the drawing goes, and a file the browser can't show. The browser tests draw it in
// the strict sandbox, with real images.
import { mountForTest } from "@compmd/pack/testing";
import { afterEach, describe, expect, it, vi } from "vitest";
import component, { clamped, CLASSES, clipAt, percentAt } from "./before-after.ts";

const image = (name: string) => new File(["<svg xmlns='http://www.w3.org/2000/svg'/>"], name, { type: "image/svg+xml" });

/** The component comparing two images, the divider at `start`. */
const drawing = (start = 50) => mountForTest(component, { params: { before: image("before.svg"), after: image("after.svg"), start }, fallback: "The wall, before and after" });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("clamped and clipAt", () => {
  it("holds the divider between the edges, halfway for a value that isn't a number", () => {
    expect([clamped(-5), clamped(30), clamped(140), clamped(Number.NaN)]).toEqual([0, 30, 100, 50]);
  });

  it("clips the after image to what lies right of the divider", () => {
    expect(clipAt(30)).toBe("inset(0 0 0 30%)");
    expect(clipAt(120)).toBe("inset(0 0 0 100%)");
  });
});

describe("percentAt", () => {
  it("puts the divider under the pointer, held at the edges, halfway on a picture with no width", () => {
    const box = { left: 100, width: 200 };
    expect([percentAt(150, box), percentAt(300, box), percentAt(40, box), percentAt(380, box), percentAt(150, { left: 0, width: 0 })]).toEqual([25, 100, 0, 100, 50]);
  });
});

describe("before-after", () => {
  it("lays the after image over the before image, clipped at the start, in a group labelled by the fallback", async () => {
    const shown = drawing(30);
    await shown.settled();
    const root = shown.target.querySelector(`.${CLASSES.root}`);
    expect(root?.getAttribute("role")).toBe("group");
    expect(root?.getAttribute("aria-label")).toBe("The wall, before and after");
    const [before, after] = Array.from(shown.target.querySelectorAll("img"));
    expect([before?.alt, after?.alt]).toEqual(["Before", "After"]);
    expect(before?.src).toMatch(/^blob:/);
    expect(after?.style.clipPath).toBe("inset(0 0 0 30%)");
    expect(shown.target.querySelector<HTMLInputElement>(`.${CLASSES.handle}`)?.value).toBe("30");
    shown.destroy();
  });

  it("moves the divider with the range, which the arrow keys move and a screen reader names", async () => {
    const shown = drawing();
    await shown.settled();
    const handle = shown.target.querySelector<HTMLInputElement>(`.${CLASSES.handle}`);
    if (handle === null) throw new Error("no range");
    expect(handle.getAttribute("aria-label")).toContain("before on its left");
    handle.value = "75";
    handle.dispatchEvent(new Event("input"));
    expect(shown.target.querySelector<HTMLImageElement>(`.${CLASSES.after}`)?.style.clipPath).toBe("inset(0 0 0 75%)");
    expect(shown.target.querySelector<HTMLElement>(`.${CLASSES.divider}`)?.style.left).toBe("75%");
    shown.destroy();
  });

  it("drags the divider from anywhere on the picture, following the pointer while it is pressed", async () => {
    const shown = drawing();
    await shown.settled();
    const root = shown.target.querySelector<HTMLElement>(`.${CLASSES.root}`);
    if (root === null) throw new Error("no picture");
    vi.spyOn(root, "getBoundingClientRect").mockReturnValue({ left: 0, width: 400 } as DOMRect);
    const captured = new Set<number>();
    root.setPointerCapture = (id) => captured.add(id);
    root.hasPointerCapture = (id) => captured.has(id);
    const pointer = (type: string, clientX: number) => root.dispatchEvent(new PointerEvent(type, { clientX, pointerId: 1, button: 0, bubbles: true, cancelable: true }));
    const at = () => shown.target.querySelector<HTMLElement>(`.${CLASSES.divider}`)?.style.left;
    pointer("pointermove", 40);
    expect(at()).toBe("50%");
    pointer("pointerdown", 100);
    expect(at()).toBe("25%");
    pointer("pointermove", 300);
    expect([at(), shown.target.querySelector<HTMLImageElement>(`.${CLASSES.after}`)?.style.clipPath]).toEqual(["75%", "inset(0 0 0 75%)"]);
    expect(globalThis.document.activeElement?.className).toBe(CLASSES.handle);
    captured.clear();
    pointer("pointermove", 200);
    expect(at()).toBe("75%");
    shown.destroy();
  });

  it("shows a grip with two arrows on the divider, which a screen reader skips", async () => {
    const shown = drawing();
    await shown.settled();
    const grip = shown.target.querySelector(`.${CLASSES.divider} .${CLASSES.grip}`);
    expect(grip?.querySelectorAll("polyline").length).toBe(2);
    expect(grip?.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    shown.destroy();
  });

  it("revokes its images' URLs when the drawing goes", async () => {
    const revoked = vi.spyOn(URL, "revokeObjectURL");
    const shown = drawing();
    await shown.settled();
    const urls = Array.from(shown.target.querySelectorAll("img"), (img) => img.src);
    shown.destroy();
    expect(revoked.mock.calls.map(([url]) => url)).toEqual(urls);
  });

  it("fails on a file the browser can't show, naming it, and shows the fallback", async () => {
    vi.spyOn(HTMLImageElement.prototype, "decode").mockRejectedValue(new Error("EncodingError"));
    const shown = drawing();
    await shown.settled();
    expect(shown.failures).toEqual([expect.stringMatching(/before\.svg isn't an image the browser can show|after\.svg isn't an image the browser can show/)]);
    expect(shown.target.textContent).toBe("The wall, before and after");
    shown.destroy();
  });
});
