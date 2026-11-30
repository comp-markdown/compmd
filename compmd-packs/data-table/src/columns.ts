// A table's columns: the fields a use names, or every field of its rows in the order they first come.

/** One record of the data: a row of a CSV, an item of a JSON list. */
export type Row = Record<string, unknown>;

/**
 * The columns of `rows`: `given` when the use names them, else each field the rows have, in the order they first come.
 *
 * @example
 * columnsOf([{ name: "Ana", city: "Lisbon" }, { name: "Kenji", team: "Ops" }]); // ["name", "city", "team"]
 */
export function columnsOf(rows: Row[], given?: string[]): string[] {
  if (given !== undefined && given.length > 0) return given;
  const fields = new Set<string>();
  for (const row of rows) for (const field of Object.keys(row)) fields.add(field);
  return [...fields];
}

/** A cell as the table shows and searches it: text, a number, or empty; a record or a list as JSON. */
export function cellOf(value: unknown): string | number {
  if (value === undefined || value === null) return "";
  if (typeof value === "number" || typeof value === "string") return value;
  if (typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}
