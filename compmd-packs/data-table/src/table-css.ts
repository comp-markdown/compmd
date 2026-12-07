// The table's styles, the pack's own in place of Grid.js's theme, which is light only: borders and shading from the
// text's colour, so it follows the page's scheme and type; rules between rows and between columns, none around; the
// table as wide as its content, at most the box, its text wrapping; the search hidden on paper, the whole table printed.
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
@media print { .compmd-data-table .gridjs-search { display: none; } }
`;
