import { describe, expect, it } from "vitest";
import { accepts, fileNameOf, fileTypeOf } from "./file-types.ts";

describe("fileTypeOf", () => {
  it("takes the given type without its parameters, else the extension's", () => {
    expect(fileTypeOf("Text/CSV; charset=utf-8", "tides.csv")).toBe("text/csv");
    expect(fileTypeOf("", "Minutes.PDF")).toBe("application/pdf");
    expect(fileTypeOf(null, "wonderwall.gp5")).toBe("application/x-guitar-pro");
    expect(fileTypeOf(undefined, "notes")).toBe("");
    expect(fileTypeOf("", ".hidden")).toBe("");
  });
});

describe("accepts", () => {
  it("matches media types exactly or by their kind, and extensions against the name", () => {
    expect(accepts(undefined, "", "anything")).toBe(true);
    expect(accepts(["application/pdf", ".pdf"], "application/octet-stream", "minutes.pdf")).toBe(true);
    expect(accepts(["image/*"], "image/png", "map.png")).toBe(true);
    expect(accepts([" Application/PDF "], "application/pdf", "x")).toBe(true);
    expect(accepts([".gp5"], "application/pdf", "minutes.pdf")).toBe(false);
    expect(accepts(["image/*"], "application/pdf", "minutes.pdf")).toBe(false);
  });
});

describe("fileNameOf", () => {
  it("takes the last segment of the path, decoded, without a query or fragment", () => {
    expect(fileNameOf("https://example.org/songs/Wonder%20wall.gp5?v=2#intro")).toBe("Wonder wall.gp5");
    expect(fileNameOf("./minutes.pdf")).toBe("minutes.pdf");
    expect(fileNameOf("https://example.org/")).toBe("file");
    expect(fileNameOf("./100%.txt")).toBe("100%.txt");
  });
});
