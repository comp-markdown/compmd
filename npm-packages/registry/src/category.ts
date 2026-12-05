// A pack's category (the companion, *A registry pack*): a short label of its own choosing that a registry, a site or
// an editor lists it under. A list shows the labels it knows in its order, then any other by name.

/** A category's form: lowercase words, joined by `-`, at most 32 characters. */
const CATEGORY = /^(?=.{1,32}$)[a-z0-9]+(-[a-z0-9]+)*$/;

/** Whether `value` is a category: lowercase words, joined by `-`, at most 32 characters. */
export const isCategory = (value: unknown): value is string => typeof value === "string" && CATEGORY.test(value);

/** The labels a list knows, in the order it shows them (decided in CR-286): any other comes after them by name, then `other`. */
export const KNOWN_CATEGORIES: readonly string[] = ["layout", "logic", "data", "text", "media", "diagrams", "music", "embeds"];

/**
 * A category's heading in a list: the label, capitalized, its words apart.
 *
 * @example
 * categoryHeading("data"); // "Data"
 * categoryHeading("sheet-music"); // "Sheet music"
 */
export function categoryHeading(category: string): string {
  const words = category.split("-").join(" ");
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}

/** Where `category` comes in a list: the known ones in their order, any other by name, `other` last. */
export function compareCategories(a: string, b: string): number {
  const rank = (category: string) => (category === "other" ? KNOWN_CATEGORIES.length + 1 : KNOWN_CATEGORIES.includes(category) ? KNOWN_CATEGORIES.indexOf(category) : KNOWN_CATEGORIES.length);
  return rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0);
}

/**
 * The category `manifest`, a pack's `package.json`, gives in its `compmd` object: its label, or `other` for a value that
 * isn't a category's form, as the companion says a tool lists it; `undefined` when it gives none.
 *
 * @example
 * categoryOf({ compmd: { document: "index.comp.md", category: "maps" } }); // "maps"
 * categoryOf({ compmd: { category: "Maps & places" } }); // "other"
 * categoryOf({ compmd: "index.comp.md" }); // undefined
 */
export function categoryOf(manifest: { compmd?: unknown }): string | undefined {
  const field = manifest.compmd;
  if (typeof field !== "object" || field === null || !("category" in field)) return undefined;
  return isCategory(field.category) ? field.category : "other";
}
