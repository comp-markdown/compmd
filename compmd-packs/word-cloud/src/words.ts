// A word cloud's words, read from data rows by the fields a use names: each its text and its weight, heaviest first.

/** A record of the rows, such as a CSV file's row. */
export type Row = Record<string, unknown>;

/** A word and its weight. */
export interface Word {
  text: string;
  weight: number;
}

/** The weight `value` gives: a number, or a number written as text, as a CSV file's are. */
function weightOf(value: unknown): number | undefined {
  const weight = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
  return Number.isFinite(weight) ? weight : undefined;
}

/**
 * The words of `rows`, heaviest first, those with no text or a weight of none left out. Throws, naming the row, when
 * a weight isn't a number or is below zero: a cloud that sized it at random would say something false.
 */
export function wordsOf(rows: readonly Row[], fields: { text: string; size: string }): Word[] {
  return rows
    .flatMap((row, i): Word[] => {
      const text = row[fields.text];
      if (typeof text !== "string" && typeof text !== "number") return [];
      const weight = weightOf(row[fields.size]);
      if (weight === undefined || weight < 0) throw new Error(`row ${String(i + 1)}'s \`${fields.size}\` isn't a weight: write a number, 0 or more`);
      const word = String(text).trim();
      return word === "" || weight === 0 ? [] : [{ text: word, weight }];
    })
    .sort((a, b) => b.weight - a.weight);
}
