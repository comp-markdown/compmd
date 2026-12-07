import { describe, expect, it } from "vitest";
import { fallbackMessage } from "./fallback-message.ts";

describe("fallbackMessage", () => {
  it("says why a file param's file can't be had", () => {
    expect(fallbackMessage({ component: "embed-pdf", reason: "file", param: "src", why: "type" })).toBe("the file of `src` can't be had: it isn't of a type its `accept` lists");
    expect(fallbackMessage({ component: "embed-pdf", reason: "file", param: "src", why: "too-large" })).toBe("the file of `src` can't be had: it is larger than the cap for a file read");
    expect(fallbackMessage({ component: "embed-pdf", reason: "file" })).toBe("the file of `` can't be had: it isn't there, or its server refused it");
  });

  it("gives what a component threw, and nothing without it", () => {
    expect(fallbackMessage({ component: "chart", reason: "threw", error: new Error("no data") })).toBe("no data");
    expect(fallbackMessage({ component: "chart", reason: "threw", error: "no data" })).toBe("no data");
    expect(fallbackMessage({ component: "chart", reason: "missing" })).toBe("");
  });
});
