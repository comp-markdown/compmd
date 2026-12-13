// `data-table`: data rows as a table the reader sorts by a column's header and searches (docs/first-components.md,
// item 14), drawn by Grid.js, strict. Its body is the author's Markdown table, its fallback (spec §4.5), which it
// doesn't show: it draws from `rows`. Numbers are written in the box's language and sorted as numbers. A table of more
// rows than `visibleRows` shows that many, with a button under it for the rest.
import { Grid, h } from "gridjs";
import { component, DrawingSheet, type Context } from "@compmd/pack/component";
import { cellParts, cellText, compareCells } from "./cell-links.ts";
import { cellOf, columnsOf, type Row } from "./columns.ts";
import { TABLE_CSS } from "./table-css.ts";
import { TableFold } from "./table-fold.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  rows: Row[];
  columns?: string[];
  search: boolean;
  sort: boolean;
  visibleRows: number;
}

/** A cell as `lang` writes it: a number grouped from five digits only, so a year reads as written (2021, but 12,500). */
export function cellWriter(lang: string): (cell: unknown) => string {
  const number = new Intl.NumberFormat(lang, { useGrouping: "min2" });
  return (cell) => (typeof cell === "number" ? number.format(cell) : String(cell));
}

/**
 * A cell as the table draws it: as `write` writes it, its Markdown links as links (`cell-links.ts`). A link the reader
 * follows goes to the host, which resolves a relative one against the document and shows the URL first (spec §15).
 */
function cellShown(write: (cell: unknown) => string): (cell: unknown) => string | ReturnType<typeof h> {
  return (cell) => {
    if (typeof cell !== "string") return write(cell);
    const parts = cellParts(cell);
    if (parts.every((part) => !("href" in part))) return cell;
    return h("span", null, ...parts.map((part) => ("href" in part ? h("a", { href: part.href }, part.text) : part.text)));
  };
}

/**
 * Grid.js's settings for `params`, in `lang`: a column per field, a row per record, numbers written as `lang` does, and
 * links drawn as links, searched and sorted by their labels.
 */
export function gridConfig(params: Params, lang: string) {
  const fields = columnsOf(params.rows, params.columns);
  const write = cellWriter(lang);
  return {
    columns: fields.map((field) => ({
      id: field,
      name: field,
      formatter: cellShown(write),
      attributes: (cell: unknown) => (typeof cell === "number" ? { className: "compmd-number" } : {}),
      ...(params.sort ? { sort: { compare: compareCells } } : {}),
    })),
    data: params.rows.map((row) => fields.map((field) => cellOf(row[field]))),
    search: params.search ? { selector: (cell: unknown) => String(cellText(cell)) } : false,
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
  const under = target.ownerDocument.createElement("div");
  under.className = "compmd-data-table";
  target.append(box, under);
  const sheet = new DrawingSheet(target);
  sheet.replace(TABLE_CSS, box);
  let grid: Grid | undefined;
  let watching: MutationObserver | undefined;
  const draw = (params: Params) => {
    try {
      const config = gridConfig(params, context.lang);
      // Drawn again from nothing, so the rows looked for are the new ones.
      watching?.disconnect();
      box.replaceChildren();
      grid?.destroy();
      grid = new Grid(config);
      grid.render(box);
      const visibleRows = Math.trunc(params.visibleRows);
      under.replaceChildren();
      if (visibleRows > 0 && params.rows.length > visibleRows) {
        const fold = new TableFold(target.ownerDocument, box, visibleRows, cellWriter(context.lang));
        under.append(fold.button);
        // The rows change as the reader searches and sorts: the fold follows.
        watching = new MutationObserver(() => {
          fold.apply();
        });
        watching.observe(box, { childList: true, subtree: true, characterData: true });
      }
      context.busy(tableShown(box));
    } catch (error) {
      context.fail(error instanceof Error ? error.message : String(error));
    }
  };
  draw(context.params);
  return {
    update: draw,
    destroy: () => {
      watching?.disconnect();
      grid?.destroy();
      sheet.drop();
      target.replaceChildren();
    },
  };
});
