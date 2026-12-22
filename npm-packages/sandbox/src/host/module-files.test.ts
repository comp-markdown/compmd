import { afterEach, describe, expect, it, vi } from "vitest";
import type { ComponentCode } from "../protocol/messages.ts";
import { withModuleFiles } from "./module-files.ts";

const BASE = "https://notes.example/frames/strict.html";
const diagram = (url: string): ComponentCode => ({ name: "diagram", level: "strict", pack: "@kit/diagram", module: { url, integrity: "sha384-x" } });

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("withModuleFiles", () => {
  it("fetches a built module once for every frame, checked by its hash, and gives its file", async () => {
    const fetched = vi.fn(() => Promise.resolve(new Response("export default () => {};")));
    vi.stubGlobal("fetch", fetched);
    const [first] = (await withModuleFiles([diagram("../packs/once.js")], BASE, true)) ?? [];
    const [second] = (await withModuleFiles([diagram("../packs/once.js")], BASE, true)) ?? [];
    expect(first).toEqual({ name: "diagram", level: "strict", pack: "@kit/diagram", binding: "plain", code: expect.any(Blob) as Blob, place: "https://notes.example/packs/once.js" });
    expect(second).toEqual(first);
    expect(fetched.mock.calls).toEqual([["https://notes.example/packs/once.js", { integrity: "sha384-x" }]]);
  });

  it("leaves a module by its URL when the page can't have its file", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("refused"))));
    expect(await withModuleFiles([diagram("/packs/refused.js")], BASE, true)).toEqual([diagram("/packs/refused.js")]);
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("", { status: 404 }))));
    expect(await withModuleFiles([diagram("/packs/missing.js")], BASE, true)).toEqual([diagram("/packs/missing.js")]);
  });

  it("fetches nothing outside Chromium, nor for code it has or a module compiled ahead", () => {
    const own: ComponentCode = { name: "note", level: "strict", binding: "plain", code: "export default () => {};" };
    const ahead: ComponentCode = { name: "card", level: "strict", module: { url: "/packs/card.js", integrity: "sha384-x" }, binding: "react" };
    expect(withModuleFiles([diagram("/packs/other.js")], BASE, false)).toBeUndefined();
    expect(withModuleFiles([own, ahead], BASE, true)).toBeUndefined();
  });
});
