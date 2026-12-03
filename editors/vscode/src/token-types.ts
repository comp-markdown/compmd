// A TextMate scope as a semantic token type (content-languages.md, decision 7): a pack's grammar can't be added to VS
// Code once it is running, so its tokens reach the editor as semantic tokens, each by the type nearest its scope.

/** Scope prefixes, most specific first, and the semantic token type each is coloured as. */
const NEAREST: readonly (readonly [prefix: string, type: string])[] = [
  ["comment", "comment"],
  ["string.regexp", "regexp"],
  ["string", "string"],
  ["constant.numeric", "number"],
  ["constant.language", "keyword"],
  ["constant", "enumMember"],
  ["keyword.operator", "operator"],
  ["keyword", "keyword"],
  ["storage.type", "keyword"],
  ["storage", "keyword"],
  ["entity.name.function", "function"],
  ["support.function", "function"],
  ["entity.name.type", "type"],
  ["entity.name.class", "class"],
  ["support.type", "type"],
  ["support.class", "class"],
  ["entity.name.tag", "type"],
  ["entity.other.attribute-name", "property"],
  ["entity.name", "type"],
  ["variable.parameter", "parameter"],
  ["variable.other.property", "property"],
  ["variable", "variable"],
  ["punctuation.definition.string", "string"],
  ["punctuation.definition.comment", "comment"],
];

/** The type of the most specific scope in `scopes` (innermost last, as `vscode-textmate` gives them) that `legend` has; none for text a grammar leaves plain. */
export function tokenTypeOf(scopes: readonly string[], legend: readonly string[]): number | undefined {
  for (const scope of [...scopes].reverse()) {
    const type = NEAREST.find(([prefix]) => scope === prefix || scope.startsWith(`${prefix}.`))?.[1];
    if (type === undefined) continue;
    const index = legend.indexOf(type);
    if (index !== -1) return index;
  }
  return undefined;
}
