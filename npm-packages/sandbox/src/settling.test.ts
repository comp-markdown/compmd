// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { Settling, stylesheetsLoaded, type SettlingParts } from "./settling.ts";

/** A stylesheet link in `document`'s head, still loading: happy-dom loads none. */
function loading(document: Document, rel = "stylesheet"): HTMLLinkElement {
  const link = document.createElement("link");
  link.setAttribute("rel", rel);
  Object.defineProperty(link, "sheet", { configurable: true, value: null });
  return document.head.appendChild(link);
}

/** Whether `promise` has settled, once what is queued has run. */
async function settled(promise: Promise<unknown>): Promise<boolean> {
  let done = false;
  void promise.then(() => (done = true));
  await new Promise((resolve) => setTimeout(resolve, 0));
  return done;
}

afterEach(() => {
  document.head.replaceChildren();
  vi.restoreAllMocks();
});

describe("Settling", () => {
  /** A window with nothing to wait for, whose layout changes on the first `moves` passes. */
  const windowParts = (moves: number): SettlingParts & { passes: number } => {
    const parts = {
      passes: 0,
      drawn: () => Promise.resolve(),
      frames: () => [],
      root: () => document.body,
      layOut: () => {
        parts.passes += 1;
        return parts.passes <= moves;
      },
    };
    return parts;
  };

  it("settles a window the browser doesn't draw, whose animation frames never come", async () => {
    // A cross-origin frame off screen in Chrome, a tab in the background.
    const frame = vi.spyOn(globalThis, "requestAnimationFrame").mockImplementation(() => 0);
    // happy-dom has no font loading: its fonts are loaded.
    Object.defineProperty(document, "fonts", { configurable: true, value: { ready: Promise.resolve() } });
    const heard = vi.fn();
    const settling = new Settling(windowParts(0), heard);
    settling.changed();
    await settling.whenSettled();
    expect(settling.settled).toBe(true);
    expect(heard).toHaveBeenCalledOnce();
    expect(frame).not.toHaveBeenCalled();
  });

  it("lays out again while its layout changes what it shows, and settles after a pass that changes nothing", async () => {
    Object.defineProperty(document, "fonts", { configurable: true, value: { ready: Promise.resolve() } });
    const parts = windowParts(2);
    const heard = vi.fn();
    const settling = new Settling(parts, heard);
    settling.changed();
    await settling.whenSettled();
    expect(parts.passes).toBe(3);
    expect(heard).toHaveBeenCalledOnce();
  });
});

describe("stylesheetsLoaded", () => {
  it("never looks through the whole document, however many views settle in it", async () => {
    const scan = vi.spyOn(document, "querySelectorAll");
    for (let i = 0; i < 50; i++) await stylesheetsLoaded(document);
    expect(scan).not.toHaveBeenCalled();
  });

  it("waits for a stylesheet link still loading, one added after an earlier view settled too", async () => {
    await stylesheetsLoaded(document);
    const link = loading(document);
    const waiting = stylesheetsLoaded(document);
    expect(await settled(waiting)).toBe(false);
    link.dispatchEvent(new Event("load"));
    expect(await settled(waiting)).toBe(true);
  });

  it("waits for a stylesheet that fails as for one that loads, and for no other link", async () => {
    loading(document, "icon");
    loading(document, "preload");
    expect(await settled(stylesheetsLoaded(document))).toBe(true);
    const link = loading(document);
    const waiting = stylesheetsLoaded(document);
    link.dispatchEvent(new Event("error"));
    expect(await settled(waiting)).toBe(true);
  });
});
