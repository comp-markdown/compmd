import { describe, expect, it } from "vitest";
import type { FileParam } from "./file-params.ts";
import { isWritable, modeOf, viewReasonOf, type ModeState, type StateFiles } from "./state-files.ts";

const plan = (marks: Partial<FileParam> = {}): FileParam => ({ key: "src", url: "./garden-plan.excalidraw", destination: "file", pack: false, read: true, write: true, accept: [".excalidraw", "application/vnd.excalidraw+json"], ...marks });
const writer: StateFiles = { write: () => Promise.resolve() };
const state = (marks: Partial<ModeState> = {}): ModeState => ({ stateFiles: writer, readOnly: false, printing: false, ...marks });

describe("isWritable", () => {
  it("takes the document's own file of a name one of accept's extensions ends, in any case", () => {
    expect(isWritable(plan())).toBe(true);
    expect(isWritable(plan({ url: "./plans/Garden.v2.EXCALIDRAW?draft#top" }))).toBe(true);
  });

  it("refuses a pack's file, a name accept doesn't list, and an accept of media types only", () => {
    expect(isWritable(plan({ pack: true }))).toBe(false);
    expect(isWritable(plan({ url: "./notes.md" }))).toBe(false);
    expect(isWritable(plan({ url: "./plans/" }))).toBe(false);
    expect(isWritable(plan({ accept: ["application/vnd.excalidraw+json"] }))).toBe(false);
    const unlisted = plan();
    delete unlisted.accept;
    expect(isWritable(unlisted)).toBe(false);
    expect(isWritable(plan({ destination: "url" }))).toBe(false);
  });
});

describe("viewReasonOf", () => {
  it("lets a use with a writable state file edit, given a writer", () => {
    expect(viewReasonOf("excalidraw", [plan()], state())).toBeUndefined();
    expect(modeOf([plan()], undefined)).toBe("edit");
  });

  it("gives no reason to a use with no state file, which views", () => {
    expect(viewReasonOf("chart", [], state({ stateFiles: undefined }))).toBeUndefined();
    expect(modeOf([], undefined)).toBe("view");
  });

  it("says why a use views: a print, a read-only view, no writer, the host's answer, a file it can't write", () => {
    expect(viewReasonOf("excalidraw", [plan()], state({ printing: true, readOnly: true }))).toBe("print");
    expect(viewReasonOf("excalidraw", [plan()], state({ readOnly: true, stateFiles: undefined }))).toBe("read-only");
    expect(viewReasonOf("excalidraw", [plan()], state({ stateFiles: undefined }))).toBe("no-writer");
    const denying: StateFiles = { ...writer, viewReason: (component) => (component === "excalidraw" ? "denied" : undefined) };
    expect(viewReasonOf("excalidraw", [plan()], state({ stateFiles: denying }))).toBe("denied");
    expect(viewReasonOf("sketch", [plan()], state({ stateFiles: denying }))).toBeUndefined();
    expect(viewReasonOf("excalidraw", [plan(), plan({ key: "template", pack: true })], state())).toBe("unwritable");
    expect(modeOf([plan()], "print")).toBe("view");
  });
});
