// The table as paper prints it: every row, in a plain table, when the screen shows the rows a page at a time.

/**
 * A plain table in `document` with `head` as its header and `rows` as its rows, each cell written by `write`; a
 * number's cell has the class a number has on screen.
 *
 * @example
 * paperTable(document, ["title", "year"], [["Piranesi", 2020]], String);
 */
export function paperTable(document: Document, head: readonly string[], rows: readonly (readonly (string | number)[])[], write: (cell: string | number) => string): HTMLTableElement {
  const table = document.createElement("table");
  const headRow = table.createTHead().insertRow();
  for (const field of head) {
    const cell = document.createElement("th");
    cell.textContent = field;
    headRow.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const shown = body.insertRow();
    for (const value of row) {
      const cell = shown.insertCell();
      cell.textContent = write(value);
      if (typeof value === "number") cell.className = "compmd-number";
    }
  }
  return table;
}
