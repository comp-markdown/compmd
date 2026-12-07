import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import { cellOf, columnsOf } from "./columns.ts";
import mount, { gridConfig, type Params } from "./data-table.ts";

const BOOKS = [
  { title: "Piranesi", year: 2020, pages: 272 },
  { title: "Station Eleven", year: 2014, pages: 1333, note: { shelf: 2 } },
];

const use = (params: Partial<Params>): Record<string, unknown> => ({ rows: BOOKS, search: true, sort: true, visibleRows: 10, ...params });

/** `count` numbered rows. */
const numbered = (count: number) => Array.from({ length: count }, (_, index) => ({ n: index + 1 }));

/** The table's header and cells, as they read. */
const tableOf = (target: Element) => ({
  head: Array.from(target.querySelectorAll("th"), (th) => th.textContent.trim()),
  rows: Array.from(target.querySelectorAll("tbody tr"), (tr) => Array.from(tr.querySelectorAll("td"), (td) => td.textContent)),
});

describe("columnsOf and cellOf", () => {
  it("take the fields a use names, or every field in the order they first come", () => {
    expect(columnsOf(BOOKS)).toEqual(["title", "year", "pages", "note"]);
    expect(columnsOf(BOOKS, ["year", "title"])).toEqual(["year", "title"]);
    expect(columnsOf(BOOKS, [])).toEqual(["title", "year", "pages", "note"]);
  });

  it("show a cell as text or a number, nothing as empty, and a record as JSON", () => {
    expect([cellOf("a"), cellOf(3), cellOf(undefined), cellOf(null), cellOf(true), cellOf({ shelf: 2 })]).toEqual(["a", 3, "", "", "true", '{"shelf":2}']);
  });
});

describe("gridConfig", () => {
  it("gives a column per field and writes numbers in the box's language", () => {
    const config = gridConfig({ rows: BOOKS, columns: ["title", "pages"], search: false, sort: true, visibleRows: 10 }, "de");
    expect(config.columns.map(({ id }) => id)).toEqual(["title", "pages"]);
    expect(config.data).toEqual([
      ["Piranesi", 272],
      ["Station Eleven", 1333],
    ]);
    expect([config.columns[1]?.formatter(1333), config.columns[1]?.formatter(12500.5)]).toEqual(["1333", new Intl.NumberFormat("de", { useGrouping: "min2" }).format(12500.5)]);
    expect(config.columns[1]?.formatter(12500.5)).toMatch(/^12\.500,5$/);
    expect(config.columns[1]?.attributes(1333)).toEqual({ className: "compmd-number" });
    expect([config.search, config.sort]).toEqual([false, true]);
  });

  it("leaves the columns' widths to the browser, so the table fits the box", () => {
    expect(gridConfig({ rows: BOOKS, search: true, sort: true, visibleRows: 10 }, "en").autoWidth).toBe(false);
  });
});

describe("data-table", () => {
  it("draws the rows as a table with a search box, and goes when destroyed", async () => {
    const shown = mountForTest(mount, { params: use({ columns: ["title", "year"] }), lang: "en" });
    await shown.settled();
    expect(tableOf(shown.target)).toEqual({
      head: ["title", "year"],
      rows: [
        ["Piranesi", "2020"],
        ["Station Eleven", "2014"],
      ],
    });
    expect(shown.target.querySelector("input")).not.toBeNull();
    shown.destroy();
    expect(shown.target.childElementCount).toBe(0);
  });

  it("folds a long table to its first rows, every row in it, the button under it showing as many more at each click", async () => {
    const shown = mountForTest(mount, { params: use({ rows: numbered(12), visibleRows: 5 }) });
    await shown.settled();
    const rowsShown = () => Array.from(shown.target.querySelectorAll<HTMLElement>("tbody tr")).filter((row) => !row.hidden).length;
    const button = shown.target.querySelector<HTMLButtonElement>(".compmd-data-table-more");
    const state = () => [rowsShown(), button?.textContent, button?.getAttribute("aria-label")];
    expect(shown.target.querySelectorAll("tbody tr").length).toBe(12);
    expect(state()).toEqual([5, "+ 5", "More rows"]);
    button?.click();
    expect(state()).toEqual([10, "+ 2", "More rows"]);
    button?.click();
    expect(state()).toEqual([12, "−", "Fewer rows"]);
    button?.click();
    expect(state()).toEqual([5, "+ 5", "More rows"]);
    // As many rows as it shows, or 0: nothing folds, and no button.
    for (const visibleRows of [12, 0]) {
      shown.update(use({ rows: numbered(12), visibleRows }));
      await shown.settled();
      expect(rowsShown()).toBe(12);
      expect(shown.target.querySelector(".compmd-data-table-more")).toBeNull();
    }
    shown.destroy();
  });

  it("follows new params: other columns, and no search box", async () => {
    const shown = mountForTest(mount, { params: use({}) });
    await shown.settled();
    shown.update(use({ columns: ["pages"], search: false }));
    await shown.settled();
    expect(tableOf(shown.target).head).toEqual(["pages"]);
    expect(shown.target.querySelector("input")).toBeNull();
    shown.destroy();
  });
});
