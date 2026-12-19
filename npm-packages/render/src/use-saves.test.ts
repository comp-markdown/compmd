import { describe, expect, it } from "vitest";
import { sameFileValue } from "./use-saves.ts";

describe("sameFileValue", () => {
  it("takes two files of the same bytes, the same details, and two nulls as the same", async () => {
    expect(await sameFileValue(new Blob(["plan"]), new File(["plan"], "plan.excalidraw"))).toBe(true);
    expect(await sameFileValue({ name: "a.pdf", type: "application/pdf", size: 2, modified: null }, { name: "a.pdf", type: "application/pdf", size: 2, modified: null })).toBe(true);
    expect(await sameFileValue(null, null)).toBe(true);
  });

  it("tells apart other bytes, another length, a file and its details, a file and none", async () => {
    expect(await sameFileValue(new Blob(["plan"]), new Blob(["plat"]))).toBe(false);
    expect(await sameFileValue(new Blob(["plan"]), new Blob(["plans"]))).toBe(false);
    expect(await sameFileValue(new Blob(["plan"]), { name: "plan", type: "", size: 4, modified: null })).toBe(false);
    expect(await sameFileValue(new Blob(["plan"]), null)).toBe(false);
    expect(await sameFileValue("https://example.org/a", "https://example.org/b")).toBe(false);
  });
});
