// What `sceneOf` decides itself, with Excalidraw stood in for (it doesn't load in happy-dom, which has no canvas): a
// file not there yet, a file that isn't a drawing, and a drawing handed to Excalidraw's `restore`. The browser tests
// read and write real drawings with Excalidraw.
import { describe, expect, it, vi } from "vitest";

const { restore, serializeAsJSON } = vi.hoisted(() => ({
  restore: vi.fn((data: unknown) => ({ restored: data })),
  serializeAsJSON: vi.fn(() => "{}"),
}));
vi.mock("@excalidraw/excalidraw", () => ({ restore, serializeAsJSON }));

const { fileText, sceneOf } = await import("./scene-file.ts");

describe("sceneOf", () => {
  it("starts an empty drawing when the file isn't there yet", async () => {
    await sceneOf(null);
    expect(restore).toHaveBeenLastCalledWith(null, null, null);
  });

  it("hands a drawing to Excalidraw, by its type or its list of elements, its arrows' bindings repaired", async () => {
    await sceneOf(new File(['{"type":"excalidraw","elements":[]}'], "plan.excalidraw"));
    expect(restore).toHaveBeenLastCalledWith({ type: "excalidraw", elements: [] }, null, null, { repairBindings: true });
    await sceneOf(new File(['{"elements":[]}'], "plan.excalidraw"));
    expect(restore).toHaveBeenLastCalledWith({ elements: [] }, null, null, { repairBindings: true });
  });

  it("names a file that isn't JSON, or JSON that isn't a drawing", async () => {
    await expect(sceneOf(new File(["# notes"], "notes.excalidraw"))).rejects.toThrow("notes.excalidraw isn't an Excalidraw drawing: it isn't JSON");
    await expect(sceneOf(new File(['{"title":"notes"}'], "notes.excalidraw"))).rejects.toThrow(/^notes\.excalidraw isn't an Excalidraw drawing$/);
    await expect(sceneOf(new File(["null"], "notes.excalidraw"))).rejects.toThrow(/^notes\.excalidraw isn't an Excalidraw drawing$/);
  });
});

describe("fileText", () => {
  it("writes the drawing as Excalidraw's app saves it to a local file", () => {
    fileText([], {}, {});
    expect(serializeAsJSON).toHaveBeenLastCalledWith([], {}, {}, "local");
  });
});
