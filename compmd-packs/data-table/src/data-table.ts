// `data-table`: data rows as a table the reader sorts by a column's header and searches (docs/first-components.md,
// item 14), drawn by Grid.js, strict. Its body is the author's Markdown table, its fallback (spec §4.5), which it
// doesn't show: it draws from `rows`. Numbers are written in the box's language and sorted as numbers.
import { Grid } from "gridjs";
import { component, DrawingSheet, type Context } from "@compmd/pack/component";
import { cellOf, columnsOf, type Row } from "./columns.ts";
import { TABLE_CSS } from "./table-css.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  rows: Row[];
  columns?: string[];
  search: boolean;
  sort: boolean;
}

/** Grid.js's settings for `params`, in `lang`: a column per field, a row per record, numbers written as `lang` does. */
export function gridConfig(params: Params, lang: string) {
  const fields = columnsOf(params.rows, params.columns);
  // Grouped from five digits only, so a year or a page count reads as written: 2021, 1333, but 12,500.
  const number = new Intl.NumberFormat(lang, { useGrouping: "min2" });
  return {
    columns: fields.map((field) => ({
      id: field,
      name: field,
      formatter: (cell: unknown) => (typeof cell === "number" ? number.format(cell) : String(cell)),
      attributes: (cell: unknown) => (typeof cell === "number" ? { className: "compmd-number" } : {}),
    })),
    data: params.rows.map((row) => fields.map((field) => cellOf(row[field]))),
    search: params.search,
    sort: params.sort,
    // Grid.js's own widths are each column's content as a minimum, which adds up wider than a narrow box: the table
    // then scrolls, its last columns out of sight. The browser's table layout wraps the text to fit instead.
    autoWidth: false,
    language: { search: { placeholder: "⌕" } },
  };
}

/** Resolves once `box` shows the table's rows, or that none matched: Grid.js draws them after `render` returns. */
function tableShown(box: Element): Promise<void> {
  const shown = () => box.querySelector("tbody tr") !== null;
  if (shown()) return Promise.resolve();
  return new Promise((resolve) => {
    const watching = new MutationObserver(() => {
      if (!shown()) return;
      watching.disconnect();
      resolve();
    });
    watching.observe(box, { childList: true, subtree: true });
  });
}

export default component<Params>((target, context: Context<Params>) => {
  // A table, which reads as one: a container has no label, and its fallback's text is the whole Markdown table.
  const box = target.ownerDocument.createElement("div");
  box.className = "compmd-data-table";
  target.append(box);
  const sheet = new DrawingSheet(target);
  sheet.replace(TABLE_CSS, box);
  let grid: Grid | undefined;
  const draw = (params: Params) => {
    try {
      const config = gridConfig(params, context.lang);
      // Drawn again from nothing, so the rows looked for are the new ones.
      box.replaceChildren();
      grid?.destroy();
      grid = new Grid(config);
      grid.render(box);
      context.busy(tableShown(box));
    } catch (error) {
      context.fail(error instanceof Error ? error.message : String(error));
    }
  };
  draw(context.params);
  return {
    update: draw,
    destroy: () => {
      grid?.destroy();
      sheet.drop();
      target.replaceChildren();
    },
  };
});
