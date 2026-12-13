// Markdown links in a cell's text, `[label](destination)`, several to a cell: the one piece of Markdown a cell takes.
// A destination is kept only when spec §15 lets a document link to it: relative, `#`, `https:`, `http:` or `mailto:`;
// any other link stays as written. A relative one is the document's (spec §8.6): the host resolves it when the reader
// follows it. The table searches and sorts a cell by its text, labels without their destinations.

/** A run of a cell's text: plain, or a link's label with its destination. */
export type CellPart = { text: string } | { text: string; href: string };

const LINK = /\[([^[\]\n]*)\]\(([^()\s]*)\)/g;
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const LINKED_SCHEMES = new Set(["https:", "http:", "mailto:"]);

/** Whether a document may link to `destination` (spec §15): relative, or a scheme it takes. */
export function linkable(destination: string): boolean {
  const scheme = SCHEME.exec(destination)?.[0];
  return destination !== "" && (scheme === undefined || LINKED_SCHEMES.has(scheme.toLowerCase()));
}

/**
 * The runs of `text`, its links apart. A link to a destination a document can't link to stays as written.
 *
 * @example
 * cellParts("see [Notes](notes.comp.md) and [x](javascript:void)");
 * // [{ text: "see " }, { text: "Notes", href: "notes.comp.md" }, { text: " and [x](javascript:void)" }]
 */
export function cellParts(text: string): CellPart[] {
  const parts: CellPart[] = [];
  let plain = "";
  let from = 0;
  for (const match of text.matchAll(LINK)) {
    const [whole, label = "", href = ""] = match;
    plain += text.slice(from, match.index);
    from = match.index + whole.length;
    if (!linkable(href)) {
      plain += whole;
      continue;
    }
    if (plain !== "") parts.push({ text: plain });
    plain = "";
    parts.push({ text: label, href });
  }
  plain += text.slice(from);
  if (plain !== "") parts.push({ text: plain });
  return parts;
}

/** A cell as it reads: a string's links by their labels, a number as it is. */
export function cellText(cell: unknown): string | number {
  if (typeof cell === "number") return cell;
  return cellParts(String(cell)).map((part) => part.text).join("");
}

/** The order of two cells by how they read: numbers as numbers, anything else as text. */
export function compareCells(a: unknown, b: unknown): number {
  const [x, y] = [cellText(a), cellText(b)];
  const [left, right] = typeof x === "number" && typeof y === "number" ? [x, y] : [String(x), String(y)];
  return left > right ? 1 : left < right ? -1 : 0;
}
