// `data-table`: data rows as a table the reader sorts by a column's header and searches (docs/first-components.md,
// item 14), drawn by Grid.js, strict. Its body is the author's Markdown table, its fallback (spec §4.5), which it
// doesn't show: it draws from `rows`. Numbers are written in the box's language and sorted as numbers.
import { Grid } from "gridjs";
import { component, DrawingSheet, type Context } from "@compmd/pack/component";
import { cellOf, columnsOf, type Row } from "./columns.ts";
import { paperTable } from "./paper-table.ts";
import { pageSizes, perPageMenu } from "./per-page-menu.ts";
import { PAGED, PAPER, TABLE_CSS } from "./table-css.ts";

/** The params, as the signature in `index.comp.md` declares them. */
export interface Params {
  rows: Row[];
  columns?: string[];
  search: boolean;
  sort: boolean;
  perPage: number;
}

/** A cell as `lang` writes it: a number grouped from five digits only, so a year reads as written (2021, but 12,500). */
export function cellWriter(lang: string): (cell: unknown) => string {
  const number = new Intl.NumberFormat(lang, { useGrouping: "min2" });
  return (cell) => (typeof cell === "number" ? number.format(cell) : String(cell));
}

/**
 * Grid.js's settings for `params`, in `lang`: a column per field, a row per record, numbers written as `lang` does,
 * `perPage` rows a page when there are more (every row on one when it is 0).
 */
export function gridConfig(params: Params, lang: string) {
  const fields = columnsOf(params.rows, params.columns);
  const write = cellWriter(lang);
  const perPage = Math.trunc(params.perPage);
  return {
    columns: fields.map((field) => ({
      id: field,
      name: field,
      formatter: write,
      attributes: (cell: unknown) => (typeof cell === "number" ? { className: "compmd-number" } : {}),
    })),
    data: params.rows.map((row) => fields.map((field) => cellOf(row[field]))),
    search: params.search,
    sort: params.sort,
    // Page numbers and arrows only: Grid.js's summary and its buttons' words are English, whatever the document's
    // language is.
    pagination: perPage > 0 && params.rows.length > perPage ? { limit: perPage, summary: false } : false,
    // Grid.js's own widths are each column's content as a minimum, which adds up wider than a narrow box: the table
    // then scrolls, its last columns out of sight. The browser's table layout wraps the text to fit instead.
    autoWidth: false,
    language: { search: { placeholder: "⌕" }, pagination: { previous: "‹", next: "›" } },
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
  const sizes = target.ownerDocument.createElement("div");
  sizes.className = "compmd-data-table";
  const paper = target.ownerDocument.createElement("div");
  paper.className = `compmd-data-table ${PAPER}`;
  target.append(box, sizes, paper);
  const sheet = new DrawingSheet(target);
  sheet.replace(TABLE_CSS, box);
  let grid: Grid | undefined;
  /** Draws `params` with `perPage` rows a page: the author's, or the reader's choice from the menu. */
  const draw = (params: Params, perPage = params.perPage) => {
    try {
      const config = gridConfig({ ...params, perPage }, context.lang);
      // The reader may choose other page sizes when the author's pages the rows.
      const author = Math.trunc(params.perPage);
      sizes.replaceChildren(
        ...(author > 0 && params.rows.length > author
          ? [
              perPageMenu(target.ownerDocument, pageSizes(author, params.rows.length), Math.trunc(perPage), (size) => {
                draw(params, size);
              }),
            ]
          : []),
      );
      // Drawn again from nothing, so the rows looked for are the new ones.
      box.replaceChildren();
      grid?.destroy();
      grid = new Grid(config);
      grid.render(box);
      // Paper has no pages to turn: it prints every row, in their place.
      const paged = config.pagination !== false;
      box.classList.toggle(PAGED, paged);
      paper.replaceChildren(
        ...(paged
          ? [
              paperTable(
                target.ownerDocument,
                config.columns.map(({ name }) => name),
                config.data,
                cellWriter(context.lang),
              ),
            ]
          : []),
      );
      context.busy(tableShown(box));
    } catch (error) {
      context.fail(error instanceof Error ? error.message : String(error));
    }
  };
  draw(context.params);
  return {
    update: (params) => {
      draw(params);
    },
    destroy: () => {
      grid?.destroy();
      sheet.drop();
      target.replaceChildren();
    },
  };
});
