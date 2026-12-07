// The page sizes a reader chooses from, and the menu that offers them.
import { describe, expect, it } from "vitest";
import { pageSizes, perPageMenu } from "./per-page-menu.ts";

describe("pageSizes", () => {
  it("offers the author's size and the usual ones smaller than the rows, then every row", () => {
    expect(pageSizes(10, 325)).toEqual([10, 25, 50, 100, 325]);
    expect(pageSizes(5, 120)).toEqual([5, 10, 25, 50, 100, 120]);
    expect(pageSizes(30, 40)).toEqual([10, 25, 30, 40]);
    expect(pageSizes(10, 12)).toEqual([10, 12]);
  });
});

describe("perPageMenu", () => {
  it("lists the sizes as numbers, the chosen one selected, and tells each choice", () => {
    const chosen: number[] = [];
    const menu = perPageMenu(document, [10, 25, 40], 10, (size) => chosen.push(size));
    expect(Array.from(menu.options, (option) => [option.textContent, option.selected])).toEqual([
      ["10", true],
      ["25", false],
      ["40", false],
    ]);
    expect(menu.getAttribute("aria-label")).toBe("Rows a page");
    menu.value = "40";
    menu.dispatchEvent(new Event("change"));
    expect(chosen).toEqual([40]);
  });
});
