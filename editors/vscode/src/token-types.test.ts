import { describe, expect, it } from "vitest";
import { tokenTypeOf } from "./token-types.ts";

const LEGEND = ["type", "property", "keyword", "string", "comment", "operator", "variable"];

describe("tokenTypeOf", () => {
  it("types a token by its innermost scope the legend has", () => {
    expect(tokenTypeOf(["source.mermaid", "keyword.control.mermaid"], LEGEND)).toBe(LEGEND.indexOf("keyword"));
    expect(tokenTypeOf(["source.mermaid", "string.quoted.double.mermaid"], LEGEND)).toBe(LEGEND.indexOf("string"));
    expect(tokenTypeOf(["source.x", "keyword.operator.arrow.x"], LEGEND)).toBe(LEGEND.indexOf("operator"));
  });

  it("goes out to an enclosing scope when the innermost has no type, and leaves plain text plain", () => {
    expect(tokenTypeOf(["source.x", "comment.line.x", "punctuation.x"], LEGEND)).toBe(LEGEND.indexOf("comment"));
    expect(tokenTypeOf(["source.x"], LEGEND)).toBeUndefined();
    expect(tokenTypeOf(["source.x", "constant.numeric.x"], LEGEND)).toBeUndefined();
  });
});
