import { describe, expect, it } from "vitest";
import { categoryOf, isPackCategory, PACK_CATEGORIES, PACK_CATEGORY_LABELS } from "./category.ts";

describe("a pack's category", () => {
  it("is one of the companion's eight, in the order a list shows them", () => {
    expect(PACK_CATEGORIES).toEqual(["text", "layout", "media", "data", "diagrams", "music", "embeds", "other"]);
    expect(isPackCategory("data")).toBe(true);
    expect(isPackCategory("Data")).toBe(false);
    expect(isPackCategory(3)).toBe(false);
    expect(PACK_CATEGORIES.map((category) => PACK_CATEGORY_LABELS[category])).toEqual(["Text", "Layout", "Media", "Data", "Diagrams", "Music", "Embeds", "Other"]);
  });

  it("is read from the `compmd` object, `other` for a value it doesn't name, and none when not given", () => {
    expect(categoryOf({ compmd: { document: "index.comp.md", category: "diagrams" } })).toBe("diagrams");
    expect(categoryOf({ compmd: { category: "maps" } })).toBe("other");
    expect(categoryOf({ compmd: { category: null } })).toBe("other");
    expect(categoryOf({ compmd: { document: "index.comp.md" } })).toBeUndefined();
    expect(categoryOf({ compmd: "index.comp.md" })).toBeUndefined();
    expect(categoryOf({})).toBeUndefined();
  });
});
