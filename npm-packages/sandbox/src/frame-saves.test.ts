// A frame's saves as its parent checks them (docs/component-state.md, decisions 5 and 12): only a state file of a use
// of the component that asks, sent to the frame, after a reader's action in the frame its window confirms.
import type { ExpandedComponent, ExpandedParam, FileParam } from "@compmd/render";
import { describe, expect, it } from "vitest";
import { FrameSaves } from "./frame-saves.ts";

const SRC: ExpandedParam = { key: "src", breakpoint: null, value: "./garden-plan.excalidraw", destination: "file", accept: [".excalidraw"], write: true };
const sketch: ExpandedComponent = { type: "componentLeaf", name: "excalidraw", params: [SRC], fallback: [] };
const plan: FileParam = { key: "src", url: "./garden-plan.excalidraw", destination: "file", pack: false, read: true, write: true, accept: [".excalidraw"] };

/** A frame in a window whose reader's click and focus a test sets: `readerClickIn` reads only these. */
function frameIn() {
  const state = { isActive: false, focused: false };
  const frame = {
    ownerDocument: { defaultView: { navigator: { userActivation: state } } },
    getRootNode: () => ({ activeElement: state.focused ? frame : null }),
  };
  return { iframe: frame as unknown as HTMLIFrameElement, state };
}

/** A frame's saves, with what they wrote and the actions they passed on. */
function saves() {
  const { iframe, state } = frameIn();
  const written: [string, string, number][] = [];
  const passed: string[] = [];
  const checked = new FrameSaves(
    iframe,
    (component, param, contents) => {
      written.push([component, param.url, contents.size]);
      return Promise.resolve();
    },
    () => passed.push("acted"),
  );
  checked.rendered([sketch]);
  /** The reader clicks in the frame, and the frame says so. */
  const act = () => {
    state.isActive = true;
    state.focused = true;
    checked.acted();
  };
  return { checked, written, passed, state, act };
}

describe("FrameSaves", () => {
  it("writes a save of the use's own state file after a reader's action in the frame", async () => {
    const { checked, written, passed, act } = saves();
    act();
    await checked.save("excalidraw", plan, new Blob(["{}"]));
    expect(written).toEqual([["excalidraw", "./garden-plan.excalidraw", 2]]);
    expect(passed).toEqual(["acted"]);
  });

  it("takes an action only while the window has a reader's click in the frame", async () => {
    const { checked, passed, state } = saves();
    state.focused = true;
    checked.acted();
    state.isActive = true;
    state.focused = false;
    checked.acted();
    await expect(checked.save("excalidraw", plan, new Blob([]))).rejects.toThrow("excalidraw: the save to src is refused: the reader hasn't clicked, touched or pressed a key in its box");
    expect(passed).toEqual([]);
  });

  it("refuses a file not sent, another component's, one not writable, and all once the frame loads again", async () => {
    const { checked, written, act } = saves();
    act();
    await expect(checked.save("excalidraw", { ...plan, url: "./notes.excalidraw" }, new Blob([]))).rejects.toThrow("src isn't a writable file param of its use");
    await expect(checked.save("chart", plan, new Blob([]))).rejects.toThrow("chart: the save to src is refused: src isn't a writable file param of its use");
    const readOnly = { ...plan };
    delete readOnly.write;
    await expect(checked.save("excalidraw", readOnly, new Blob([]))).rejects.toThrow("isn't a writable file param");
    checked.loaded();
    await expect(checked.save("excalidraw", plan, new Blob([]))).rejects.toThrow("the reader hasn't clicked");
    expect(written).toEqual([]);
  });

  it("takes a state file of a splice as one sent", async () => {
    const { checked, written, act } = saves();
    act();
    checked.rendered([]);
    checked.spliced([JSON.stringify({ from: 0, to: 0, nodes: [sketch], lines: 0, offset: 0 })]);
    await checked.save("excalidraw", plan, new Blob(["{}"]));
    expect(written).toHaveLength(1);
  });
});
