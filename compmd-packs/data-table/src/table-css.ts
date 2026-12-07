// The table's styles, the pack's own in place of Grid.js's theme, which is light only: borders and shading from the
// text's colour, so it follows the page's scheme and type; rules between rows and between columns, none around; the
// table as wide as its content, at most the box, its text wrapping; page numbers under a paged table; the search and
// the pages hidden on paper, where every row prints.

/** The class of a table shown a page at a time, which paper leaves out for its every row. */
export const PAGED = "compmd-data-table-paged";

/** The class of the holder of the table paper prints: hidden on screen. */
export const PAPER = "compmd-data-table-paper";

export const TABLE_CSS = `
.compmd-data-table .gridjs-search { margin-block-end: 0.5em; }
.compmd-data-table .gridjs-search-input {
  font: inherit; color: inherit; background: transparent; padding: 0.25em 0.5em; min-width: 12em;
  border: 1px solid color-mix(in srgb, currentColor 35%, transparent); border-radius: 0.25em;
}
.compmd-data-table .gridjs-wrapper { overflow-x: auto; }
.compmd-data-table table { border-collapse: collapse; width: auto; max-width: 100%; font-variant-numeric: tabular-nums; }
.compmd-data-table th, .compmd-data-table td {
  padding: 0.35em 0.75em; text-align: start; border-block-end: 1px solid color-mix(in srgb, currentColor 18%, transparent);
}
.compmd-data-table th + th, .compmd-data-table td + td { border-inline-start: 1px solid color-mix(in srgb, currentColor 18%, transparent); }
.compmd-data-table th { font-weight: 600; white-space: nowrap; }
.compmd-data-table th.gridjs-th-sort { cursor: pointer; }
.compmd-data-table .gridjs-th-content { display: inline; }
.compmd-data-table button.gridjs-sort {
  border: none; background: none; color: inherit; cursor: pointer; padding: 0 0 0 0.35em; font: inherit; opacity: 0.4;
}
.compmd-data-table button.gridjs-sort::after { content: "↕"; }
.compmd-data-table button.gridjs-sort-asc { opacity: 1; }
.compmd-data-table button.gridjs-sort-asc::after { content: "↑"; }
.compmd-data-table button.gridjs-sort-desc { opacity: 1; }
.compmd-data-table button.gridjs-sort-desc::after { content: "↓"; }
.compmd-data-table td.compmd-number { text-align: end; }
.compmd-data-table tr:nth-child(even) td { background: color-mix(in srgb, currentColor 4%, transparent); }
.compmd-data-table .gridjs-notfound td { text-align: center; opacity: 0.7; }
.compmd-data-table .gridjs-pagination { margin-block-start: 0.5em; }
.compmd-data-table .gridjs-pages { display: flex; flex-wrap: wrap; gap: 0.25em; }
.compmd-data-table .gridjs-pages button {
  font: inherit; color: inherit; background: transparent; cursor: pointer; min-width: 2em; padding: 0.15em 0.5em;
  border: 1px solid color-mix(in srgb, currentColor 25%, transparent); border-radius: 0.25em;
}
.compmd-data-table .gridjs-pages button.gridjs-currentPage { font-weight: 700; background: color-mix(in srgb, currentColor 10%, transparent); }
.compmd-data-table .gridjs-pages button:disabled { opacity: 0.4; cursor: default; }
.compmd-data-table .gridjs-pages button.gridjs-spread { border-color: transparent; cursor: default; }
.compmd-data-table-per-page {
  font: inherit; color: inherit; background: transparent; margin-block-start: 0.4em; padding: 0.15em 0.3em;
  border: 1px solid color-mix(in srgb, currentColor 25%, transparent); border-radius: 0.25em;
}
.${PAPER} { display: none; }
@media print {
  .compmd-data-table .gridjs-search, .compmd-data-table .gridjs-pagination, .compmd-data-table-per-page, .${PAGED} { display: none; }
  .${PAPER} { display: block; }
}
`;
