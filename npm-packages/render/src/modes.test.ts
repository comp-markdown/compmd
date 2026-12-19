import { describe, expect, it } from "vitest";
import type { FileParam } from "./file-params.ts";
import { Modes } from "./modes.ts";
import type { StateFiles } from "./state-files.ts";

const plan: FileParam = { key: "src", url: "./garden-plan.excalidraw", destination: "file", pack: false, read: true, write: true, accept: [".excalidraw"] };

/** A writer that records what it writes; its uses of `denied` may not save, and each saves at most 4 bytes. */
function writer() {
  const written: string[] = [];
  const stateFiles: StateFiles = {
    write: (param, _contents, component) => {
      written.push(`${component} ${param.url}`);
      return Promise.resolve();
    },
    viewReason: (component) => (component === "denied" ? "denied" : undefined),
    cap: () => 4,
  };
  return { stateFiles, written };
}

describe("Modes", () => {
  it("writes a save in edit within the cap, and refuses one in view or past it", async () => {
    const { stateFiles, written } = writer();
    const modes = new Modes(null, stateFiles);
    await modes.write("excalidraw", plan, new Blob(["{}"]));
    await expect(modes.write("excalidraw", plan, new Blob(["{ } "]))).resolves.toBeUndefined();
    await expect(modes.write("excalidraw", plan, new Blob(["{  } "]))).rejects.toThrow("excalidraw: the save to src is refused: its contents are 5 bytes, more than the cap of 4");
    await expect(modes.write("denied", plan, new Blob(["{}"]))).rejects.toThrow("denied: the save to src is refused: the use is in view mode");
    await expect(modes.write("excalidraw", { ...plan, url: "./plan.json" }, new Blob(["{}"]))).rejects.toThrow("the use is in view mode");
    modes.readOnly(true);
    await expect(modes.write("excalidraw", plan, new Blob(["{}"]))).rejects.toThrow("the use is in view mode");
    expect(written).toEqual(["excalidraw ./garden-plan.excalidraw", "excalidraw ./garden-plan.excalidraw"]);
    await expect(new Modes(null, undefined).write("excalidraw", plan, new Blob([]))).rejects.toThrow("the use is in view mode");
  });

  it("gives the page's reason and each component's, for a frame", () => {
    const { stateFiles } = writer();
    const modes = new Modes(null, stateFiles);
    expect([modes.pageReason(), modes.componentReason("denied"), modes.componentReason("excalidraw"), modes.capOf("excalidraw")]).toEqual([undefined, "denied", undefined, 4]);
    modes.printing(true);
    modes.readOnly(true);
    expect(modes.pageReason()).toBe("print");
    modes.printing(false);
    expect(modes.pageReason()).toBe("read-only");
    expect(new Modes(null, undefined).pageReason()).toBe("no-writer");
    expect(new Modes(null, undefined).capOf("excalidraw")).toBe(25 * 1024 * 1024);
  });

  it("tells its followers when it changes, the browser's print too, while any follows", () => {
    const told: string[] = [];
    const modes = new Modes(window, undefined);
    const follower = { remode: () => told.push("remode") };
    modes.follow(follower);
    window.dispatchEvent(new Event("beforeprint"));
    window.dispatchEvent(new Event("afterprint"));
    modes.readOnly(false);
    modes.remode();
    modes.unfollow(follower);
    window.dispatchEvent(new Event("beforeprint"));
    expect(told).toEqual(["remode", "remode", "remode"]);
  });
});
