// A component's box's language (spec §7.4): the nearest `lang` attribute, as HTML gives an element its language, so it
// is the use's `lang` param, the document's `md.lang` where `setLanguage` put it, or the page's.

/** `md.lang`'s default (spec §2.1), the language of a box that nothing gives one. */
export const DEFAULT_LANG = "en";

/**
 * The language `element` is in: its own `lang`, or its nearest ancestor's; `en` when none has one, or the nearest
 * says it is unknown (`lang=""`).
 *
 * @example
 * languageOf(box); // "fr" in a document whose frontmatter says `lang: fr`
 */
export function languageOf(element: Element): string {
  return element.closest("[lang]")?.getAttribute("lang") || DEFAULT_LANG;
}
