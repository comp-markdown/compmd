// A pack's shared cards, its `compmd` object's `cards` (the registry companion, *A registry pack*): kinds of one
// component, which lists of components name on its card. The publish check finds what tools would ignore.

/**
 * What is wrong with `cards`, each saying what to fix: a field that isn't a map of lists of names, a name the document
 * doesn't export (`exported`, its `export.names`; `*` exports every one), a card named on another card, and a component
 * on two cards. Whether a component names a `parent`, which tools ignore here too, is for its signature to say.
 *
 * @example
 * sharedCardProblems({ "qr-code": ["qr-wifi", "qr-fax"] }, ["qr-code", "qr-wifi"]);
 * // ["package.json's `compmd.cards` names qr-fax, which the document doesn't export: tools ignore it"]
 */
export function sharedCardProblems(cards: unknown, exported: readonly string[] | "*"): string[] {
  if (cards === undefined) return [];
  const shape = "give each component's name to the list of components on its card";
  if (typeof cards !== "object" || cards === null || Array.isArray(cards)) return [`package.json's \`compmd.cards\` is ${JSON.stringify(cards)}: ${shape}`];
  const problems: string[] = [];
  const owners = Object.keys(cards);
  const placed = new Set<string>();
  const notExported = (name: string) => exported !== "*" && !exported.includes(name);
  for (const [owner, names] of Object.entries(cards as Record<string, unknown>)) {
    if (notExported(owner)) problems.push(`package.json's \`compmd.cards\` names ${owner}, which the document doesn't export: tools ignore it`);
    if (!Array.isArray(names) || !names.every((name) => typeof name === "string")) {
      problems.push(`package.json's \`compmd.cards.${owner}\` is ${JSON.stringify(names)}: ${shape}`);
      continue;
    }
    for (const name of names) {
      if (notExported(name)) problems.push(`package.json's \`compmd.cards\` names ${name}, which the document doesn't export: tools ignore it`);
      else if (owners.includes(name)) problems.push(`package.json's \`compmd.cards.${owner}\` names ${name}, which has a card of its own: tools ignore it there`);
      else if (placed.has(name)) problems.push(`package.json's \`compmd.cards\` puts ${name} on two cards: tools show it on the first`);
      placed.add(name);
    }
  }
  return problems;
}
