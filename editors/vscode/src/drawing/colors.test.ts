import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COLORS, colorOf, isHeading } from "./colors.ts";

/** Every style the server's plan names (`crates/lsp/src/features/drawing/style.rs`), quotes at a few depths. */
const SERVER_STYLES = [
  "compmd.text",
  ...[1, 2, 3, 4, 5, 6].map((level) => `compmd.heading.${level}`),
  "compmd.heading.marker",
  "compmd.code.language",
  "compmd.code.fence",
  "compmd.code.inline",
  "compmd.rule",
  ...[1, 2, 3, 4].map((depth) => `compmd.bullet.${depth}`),
  "compmd.checkbox.checked",
  "compmd.checkbox.unchecked",
  "compmd.quote.1",
  "compmd.quote.7",
  ...["note", "tip", "important", "warning", "caution"].map((alert) => `compmd.callout.${alert}`),
  "compmd.table.border",
  "compmd.container.border",
  "compmd.component",
  "compmd.slot",
  "compmd.param",
  "compmd.frontmatter.md",
  "compmd.frontmatter",
];

describe("colorOf", () => {
  it("gives every style of the server's plan a colour", () => {
    expect(SERVER_STYLES.filter((style) => colorOf(style) === undefined)).toEqual([]);
  });

  it("names a level's colour as the design does, and every quote's one colour", () => {
    expect(colorOf("compmd.heading.2")).toBe("compmd.heading2");
    expect(colorOf("compmd.bullet.3")).toBe("compmd.bullet3");
    expect(colorOf("compmd.quote.5")).toBe("compmd.quote");
    expect(colorOf("compmd.callout.tip")).toBe("compmd.callout.tip");
    expect(colorOf("compmd.unknown")).toBeUndefined();
  });

  it("draws headings bold", () => {
    expect(isHeading("compmd.heading.1")).toBe(true);
    expect(isHeading("compmd.heading.marker")).toBe(false);
  });
});

describe("the colours the extension contributes", () => {
  it("are the ones the styles name", () => {
    const manifest = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { contributes: { colors: { id: string }[] } };
    expect(new Set(manifest.contributes.colors.map((color) => color.id))).toEqual(COLORS);
  });
});
