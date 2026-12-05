import { describe, expect, it } from "vitest";
import { categoryHeading, categoryOf, compareCategories, isCategory, KNOWN_CATEGORIES } from "./category.ts";

describe("a pack's category", () => {
  it("is a short label of lowercase words, joined by -", () => {
    expect(isCategory("data")).toBe(true);
    expect(isCategory("maps")).toBe(true);
    expect(isCategory("sheet-music")).toBe(true);
    expect(isCategory("web3")).toBe(true);
    expect(isCategory("Data")).toBe(false);
    expect(isCategory("sheet music")).toBe(false);
    expect(isCategory("-maps")).toBe(false);
    expect(isCategory("")).toBe(false);
    expect(isCategory("a".repeat(33))).toBe(false);
    expect(isCategory(3)).toBe(false);
  });

  it("is read from the `compmd` object, `other` for a value that isn't a label, and none when not given", () => {
    expect(categoryOf({ compmd: { document: "index.comp.md", category: "diagrams" } })).toBe("diagrams");
    expect(categoryOf({ compmd: { category: "maps" } })).toBe("maps");
    expect(categoryOf({ compmd: { category: "Maps & places" } })).toBe("other");
    expect(categoryOf({ compmd: { category: null } })).toBe("other");
    expect(categoryOf({ compmd: { document: "index.comp.md" } })).toBeUndefined();
    expect(categoryOf({ compmd: "index.comp.md" })).toBeUndefined();
    expect(categoryOf({})).toBeUndefined();
  });

  it("is listed with the known ones first, in their order, then any other by name, then `other`", () => {
    expect(KNOWN_CATEGORIES).toEqual(["layout", "logic", "data", "text", "media", "diagrams", "music", "embeds"]);
    expect(["other", "maps", "data", "charts", "layout"].sort(compareCategories)).toEqual(["layout", "data", "charts", "maps", "other"]);
  });

  it("is headed by its label, capitalized, its words apart", () => {
    expect(categoryHeading("data")).toBe("Data");
    expect(categoryHeading("sheet-music")).toBe("Sheet music");
  });
});
