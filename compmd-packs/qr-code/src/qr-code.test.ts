// The component with `qrcode` itself, which runs here as it does in a frame: the code it draws, labelled by the
// fallback, dark on light in either scheme, denser at a higher level, and how it fails on a value it can't hold. The
// browser tests draw it in the strict sandbox.
import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import component, { captionOf, MODULES, QUIET_ZONE, qrSvg, type Caption, type Level } from "./qr-code.ts";

/** The component drawing `value` at `level`, in `scheme`, with `caption`. */
const drawing = (value: string, level: Level = "M", scheme: "light" | "dark" = "light", caption: Caption = "none") =>
  mountForTest(component, { params: { value, level, caption }, fallback: "compmd.dev", scheme });

describe("captionOf", () => {
  it("is the fallback's text, or the value as a reader types it, or none", () => {
    const params = { value: "https://compmd.dev/festival", level: "M" as const };
    expect(captionOf({ ...params, caption: "none" }, "Our site")).toBeUndefined();
    expect(captionOf({ ...params, caption: "label" }, "Our site")).toBe("Our site");
    expect(captionOf({ ...params, caption: "value" }, "Our site")).toBe("compmd.dev/festival");
    expect(captionOf({ ...params, caption: "value", readable: "Network: Harbour" }, "")).toBe("Network: Harbour");
    expect(captionOf({ ...params, caption: "label" }, "")).toBeUndefined();
  });
});

/** The number of modules across a code, its quiet zone included, from its SVG's `viewBox`. */
const modulesAcross = (svg: string) => Number(/viewBox="0 0 (\d+) \1"/.exec(svg)?.[1]);

describe("qrSvg", () => {
  it("draws a square code with its quiet zone, dark modules on light", async () => {
    const svg = await qrSvg("https://compmd.dev/", "M");
    // A version 2 code is 25 modules across, and the quiet zone adds four on each side.
    expect(modulesAcross(svg)).toBe(25 + 2 * QUIET_ZONE);
    expect(svg).toContain(`fill="${MODULES.light}"`);
    expect(svg).toContain(`stroke="${MODULES.dark}"`);
  });

  it("draws a denser code at a higher level", async () => {
    const text = "https://example.com/festival/programme";
    expect(modulesAcross(await qrSvg(text, "H"))).toBeGreaterThan(modulesAcross(await qrSvg(text, "L")));
  });

  it("refuses an empty value, and one longer than a code holds", async () => {
    await expect(qrSvg("", "M")).rejects.toThrow("a QR code needs a `value`");
    await expect(qrSvg("x".repeat(3_000), "H")).rejects.toThrow(/too big/);
  });
});

describe("qr-code", () => {
  it("draws the code as an image labelled with the fallback text", async () => {
    const shown = drawing("https://compmd.dev/");
    await shown.settled();
    const image = shown.target.querySelector("[role=img]");
    expect(image?.getAttribute("aria-label")).toBe("compmd.dev");
    expect(image?.querySelector("svg")?.getAttribute("viewBox")).toBe("0 0 33 33");
    shown.destroy();
  });

  it("draws the same code, dark on light, in the dark scheme", async () => {
    const light = drawing("https://compmd.dev/");
    const dark = drawing("https://compmd.dev/", "M", "dark");
    await light.settled();
    await dark.settled();
    expect(dark.target.querySelector("svg")?.innerHTML).toBe(light.target.querySelector("svg")?.innerHTML);
    light.destroy();
    dark.destroy();
  });

  it("shows the caption as text under the code, the code fitted above it", async () => {
    const shown = drawing("https://compmd.dev/festival", "M", "light", "value");
    await shown.settled();
    const figure = shown.target.querySelector("[role=img] > div");
    expect(figure?.firstElementChild?.localName).toBe("svg");
    expect(figure?.querySelector("svg")?.getAttribute("preserveAspectRatio")).toBe("xMidYMid meet");
    expect(figure?.querySelector(".qr-code-caption")?.textContent).toBe("compmd.dev/festival");
    shown.update({ value: "https://compmd.dev/festival", level: "M", caption: "label" });
    await shown.settled();
    expect(shown.target.querySelector(".qr-code-caption")?.textContent).toBe("compmd.dev");
    shown.update({ value: "https://compmd.dev/festival", level: "M", caption: "none" });
    await shown.settled();
    expect(shown.target.querySelector(".qr-code-caption")).toBeNull();
    shown.destroy();
  });

  it("fails on a value it can't hold, shows the fallback, and draws once it can", async () => {
    const shown = drawing("x".repeat(3_000), "H");
    await shown.settled();
    expect(shown.failures).toEqual([expect.stringMatching(/too big/)]);
    expect(shown.target.textContent).toBe("compmd.dev");
    shown.update({ value: "https://compmd.dev/", level: "H", caption: "none" });
    await shown.settled();
    expect(shown.target.querySelector("svg")).not.toBeNull();
    shown.destroy();
  });
});
