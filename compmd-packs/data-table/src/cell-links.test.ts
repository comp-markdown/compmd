import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import { cellParts, cellText, compareCells, linkable } from "./cell-links.ts";
import mount, { gridConfig } from "./data-table.ts";

const CASES = [
  { area: "containers", cases: "[closer-alone](containers/closer-alone) [slot-lines](containers/slot-lines)" },
  { area: "leaves", cases: "[fallback](leaves/fallback)" },
];

describe("cellParts", () => {
  it("splits a cell into its text and its links, several to a cell", () => {
    expect(cellParts("see [Notes](notes.comp.md), then [the site](https://example.com/a?b=1#c).")).toEqual([
      { text: "see " },
      { text: "Notes", href: "notes.comp.md" },
      { text: ", then " },
      { text: "the site", href: "https://example.com/a?b=1#c" },
      { text: "." },
    ]);
    expect(cellParts("no links")).toEqual([{ text: "no links" }]);
    expect(cellParts("")).toEqual([]);
  });

  it("keeps as written a link to a destination a document can't link to, and what isn't a link", () => {
    for (const text of ["[x](javascript:void)", "[x](data:text/html,hi)", "[x](file:///etc/passwd)", "[x]()", "[x] (y)", "[x](a b)", "[[x]](y)"]) {
      expect(cellParts(text)).toEqual([{ text }]);
    }
  });

  it("takes relative, in-page, https, http and mailto destinations", () => {
    expect(["../a", "a.comp.md", "#top", "/root", "HTTPS://example.com", "http://example.com", "mailto:a@example.com"].every(linkable)).toBe(true);
    expect(["javascript:x", "vbscript:x", "blob:x", "app:x", ""].some(linkable)).toBe(false);
  });
});

describe("cellText and compareCells", () => {
  it("read a cell by its labels, numbers as numbers", () => {
    expect([cellText("[b](z) and [a](y)"), cellText(12), cellText("")]).toEqual(["b and a", 12, ""]);
    expect(["[b](a)", "[a](z)", "c"].sort(compareCells)).toEqual(["[a](z)", "[b](a)", "c"]);
    expect([10, 9, 100].sort(compareCells)).toEqual([9, 10, 100]);
  });
});

describe("a table with links", () => {
  it("draws its links as links, the rest as text", async () => {
    const shown = mountForTest(mount, { params: { rows: CASES, search: true, sort: true, visibleRows: 10 } });
    await shown.settled();
    const links = Array.from(shown.target.querySelectorAll("tbody a"), (a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toEqual([
      ["closer-alone", "containers/closer-alone"],
      ["slot-lines", "containers/slot-lines"],
      ["fallback", "leaves/fallback"],
    ]);
    expect(Array.from(shown.target.querySelectorAll("tbody td:nth-child(2)"), (td) => td.textContent)).toEqual(["closer-alone slot-lines", "fallback"]);
    shown.destroy();
  });

  it("searches a link by its label, never its destination", () => {
    const config = gridConfig({ rows: CASES, search: true, sort: true, visibleRows: 10 }, "en");
    const search = config.search as { selector: (cell: unknown) => string };
    expect(search.selector("[fallback](leaves/fallback)")).toBe("fallback");
    expect(config.columns[1]?.sort?.compare).toBe(compareCells);
    expect(gridConfig({ rows: CASES, search: false, sort: false, visibleRows: 10 }, "en").columns[1]?.sort).toBeUndefined();
  });
});
