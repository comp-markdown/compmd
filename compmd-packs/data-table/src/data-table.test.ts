import { mountForTest } from "@compmd/pack/testing";
import { describe, expect, it } from "vitest";
import { cellOf, columnsOf } from "./columns.ts";
import mount, { gridConfig, type Params } from "./data-table.ts";

const BOOKS = [
  { title: "Piranesi", year: 2020, pages: 272 },
  { title: "Station Eleven", year: 2014, pages: 1333, note: { shelf: 2 } },
];

const use = (params: Partial<Params>): Record<string, unknown> => ({ rows: BOOKS, search: true, sort: true, perPage: 10, ...params });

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
    const config = gridConfig({ rows: BOOKS, columns: ["title", "pages"], search: false, sort: true, perPage: 10 }, "de");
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
    expect(gridConfig({ rows: BOOKS, search: true, sort: true, perPage: 10 }, "en").autoWidth).toBe(false);
  });

  it("pages the rows when there are more than a page holds, with page numbers and arrows only", () => {
    const config = (rows: number, perPage: number) => gridConfig({ rows: numbered(rows), search: true, sort: true, perPage }, "en");
    expect(config(11, 10).pagination).toEqual({ limit: 10, summary: false });
    expect(config(10, 10).pagination).toBe(false);
    expect(config(30, 0).pagination).toBe(false);
    expect(config(30, 2.7).pagination).toEqual({ limit: 2, summary: false });
    expect(config(11, 10).language.pagination).toEqual({ previous: "‹", next: "›" });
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

  it("shows a page of the rows, and puts every row in the table paper prints", async () => {
    const shown = mountForTest(mount, { params: use({ rows: numbered(12), perPage: 5 }) });
    await shown.settled();
    const grid = shown.target.querySelector(".compmd-data-table-paged");
    const paper = shown.target.querySelector(".compmd-data-table-paper");
    expect(grid?.querySelectorAll("tbody tr").length).toBe(5);
    expect(Array.from(paper?.querySelectorAll("tbody td") ?? [], (td) => td.textContent)).toEqual(numbered(12).map(({ n }) => String(n)));
    expect(paper?.querySelector("td")?.className).toBe("compmd-number");
    // The reader chooses another size: every row, here, on one page, which paper then prints as shown.
    const menu = shown.target.querySelector<HTMLSelectElement>(".compmd-data-table-per-page");
    expect(Array.from(menu?.options ?? [], (option) => option.value)).toEqual(["5", "10", "12"]);
    if (menu === null) throw new Error("no menu");
    menu.value = "12";
    menu.dispatchEvent(new Event("change"));
    await shown.settled();
    expect(shown.target.querySelectorAll(".compmd-data-table:first-child tbody tr").length).toBe(12);
    expect(shown.target.querySelector(".compmd-data-table-paged")).toBeNull();
    expect(shown.target.querySelector<HTMLSelectElement>(".compmd-data-table-per-page")?.value).toBe("12");
    // All rows on one page: nothing to page, and nothing apart for paper.
    shown.update(use({ rows: numbered(12), perPage: 0 }));
    await shown.settled();
    expect(shown.target.querySelector(".compmd-data-table-paged")).toBeNull();
    expect(shown.target.querySelector(".compmd-data-table-paper")?.childElementCount).toBe(0);
    expect(shown.target.querySelector(".compmd-data-table-per-page")).toBeNull();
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
