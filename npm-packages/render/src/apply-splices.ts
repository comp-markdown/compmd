// Splices on a page, as an editor sends them: each in turn, or, after the document was opened (again), the first as the
// whole page. One rule for a page wherever it renders: in the host's page and in a page's frame.
import type { Page } from "./page.ts";
import type { Change } from "./stable.ts";
import type { Splice } from "./tree.ts";

/**
 * Applies `splices` to `page`, each a `Splice` or its JSON text. With `replace`, the first is of an empty tree, as
 * after opening the document (again): its nodes render as the whole page, in place of every block, and the rest
 * apply after it.
 *
 * @example
 * applySplices(page, update.splices, change, update.opened); // a reopened document replaces the page, not adds to it
 */
export function applySplices(page: Page, splices: readonly (Splice | string)[], change?: Change, replace = false): void {
  const parsed = splices.map((splice) => (typeof splice === "string" ? (JSON.parse(splice) as Splice) : splice));
  const [first, ...rest] = parsed;
  if (!replace || !first) {
    page.splice(parsed, change);
    return;
  }
  page.render({ type: "root", children: first.nodes, ...(first.inputs ? { inputs: first.inputs } : {}) }, change);
  if (rest.length > 0) page.splice(rest, change);
}
