// A pack's category (the companion, *A registry pack*): what a registry, a site or an editor lists it under.

/** The categories a pack's `compmd` object may give, in the order a list shows them. */
export const PACK_CATEGORIES = ["text", "layout", "media", "data", "diagrams", "music", "embeds", "other"] as const;

/** One of {@link PACK_CATEGORIES}. */
export type PackCategory = (typeof PACK_CATEGORIES)[number];

/** Each category's name as a list's heading writes it. */
export const PACK_CATEGORY_LABELS: Readonly<Record<PackCategory, string>> = {
  text: "Text",
  layout: "Layout",
  media: "Media",
  data: "Data",
  diagrams: "Diagrams",
  music: "Music",
  embeds: "Embeds",
  other: "Other",
};

/** Whether `value` is one of {@link PACK_CATEGORIES}. */
export const isPackCategory = (value: unknown): value is PackCategory => (PACK_CATEGORIES as readonly unknown[]).includes(value);

/**
 * The category `manifest`, a pack's `package.json`, gives in its `compmd` object: `other` when it gives another
 * value, as the companion says a tool lists it; `undefined` when it gives none.
 *
 * @example
 * categoryOf({ compmd: { document: "index.comp.md", category: "data" } }); // "data"
 * categoryOf({ compmd: { category: "maps" } }); // "other"
 * categoryOf({ compmd: "index.comp.md" }); // undefined
 */
export function categoryOf(manifest: { compmd?: unknown }): PackCategory | undefined {
  const field = manifest.compmd;
  if (typeof field !== "object" || field === null || !("category" in field)) return undefined;
  return isPackCategory(field.category) ? field.category : "other";
}
