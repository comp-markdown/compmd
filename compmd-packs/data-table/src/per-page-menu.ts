// The reader's choice of how many rows a page shows: a menu of numbers beside the page numbers, the author's
// `perPage` chosen first, the last the number of rows, which shows them all. Numbers only, as the pages are: no words
// in a language the document may not be in.

/** The class of the menu. */
export const PER_PAGE_MENU = "compmd-data-table-per-page";

/** The sizes a menu offers besides the author's own. */
const SIZES = [10, 25, 50, 100];

/**
 * The page sizes to offer for `total` rows when the author chose `perPage`: theirs and the usual sizes smaller than
 * `total`, in order, then `total` for every row.
 *
 * @example
 * pageSizes(5, 120); // [5, 10, 25, 50, 100, 120]
 */
export function pageSizes(perPage: number, total: number): number[] {
  return [...new Set([perPage, ...SIZES])].filter((size) => size > 0 && size < total).sort((a, b) => a - b).concat(total);
}

/** A menu in `document` of `sizes`, `chosen` chosen, calling `choose` with each size the reader chooses. */
export function perPageMenu(document: Document, sizes: readonly number[], chosen: number, choose: (size: number) => void): HTMLSelectElement {
  const menu = document.createElement("select");
  menu.className = PER_PAGE_MENU;
  menu.setAttribute("aria-label", "Rows a page");
  for (const size of sizes) {
    const option = document.createElement("option");
    option.value = String(size);
    option.textContent = String(size);
    menu.append(option);
  }
  menu.value = String(chosen);
  menu.addEventListener("change", () => {
    choose(Number(menu.value));
  });
  return menu;
}
