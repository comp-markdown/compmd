import { describe, expect, it } from "vitest";
import { namespaceOf, writtenCall, writtenType, type EntryFunction } from "./pack-functions.ts";

const wifiEscape: EntryFunction = {
  name: "wifiEscape",
  signature: {
    params: [
      { name: "text", type: "string", optional: false, default: null, doc: null },
      { name: "marks", type: { list: "string" }, optional: true, default: null, doc: null },
    ],
    returns: "string",
    doc: "Escapes the characters a Wi-Fi QR code's fields escape.",
  },
};

describe("a pack's functions", () => {
  it("are called after the pack's name, after its scope, in lower camel case", () => {
    expect(namespaceOf("@comp-markdown/qr-code")).toBe("qrCode");
    expect(namespaceOf("@acme/text.tools_v2")).toBe("textToolsV2");
    expect(namespaceOf("@acme/a-2b")).toBe("a-2b");
    expect(namespaceOf("@acme/charts")).toBe("charts");
  });

  it("write their types as a header does", () => {
    expect(writtenType({ map: { list: "number" } })).toBe("map<list<number>>");
    expect(writtenType({ enum: ["small", "large"] })).toBe("small | large");
    expect(writtenType({ input: "date" })).toBe("input<date>");
  });

  it("are written as a reader calls them, with their types", () => {
    expect(writtenCall("qrCode", wifiEscape)).toBe("qrCode.wifiEscape(text: string, marks: list<string>?) → string");
    expect(writtenCall("text", { name: "same", signature: { params: [], returns: null, doc: null } })).toBe("text.same() → dyn");
  });
});
