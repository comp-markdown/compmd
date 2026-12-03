// CompMD's TextMate grammar for Shiki, `@compmd/textmate`'s (compmd-grammars, CMD-21): VS Code's Markdown grammar with
// CompMD's syntax, its YAML, TOML and JSON as embedded languages. Markdown and CompMD blocks are highlighted by it, so
// every Markdown example shows CompMD's syntax. The sandbox's highlighter, the site's spec page and the blog share it.
import type { LanguageRegistration, ThemeRegistration } from "@shikijs/core";
import grammar from "@compmd/textmate/compmd.tmLanguage.json" with { type: "json" };

/** The languages CompMD's grammar embeds, by Shiki's name, loaded before it. */
export const EMBEDDED = ["markdown", "yaml", "toml", "json"] as const;

/** CompMD's grammar as Shiki's language `compmd`. */
export const COMPMD: LanguageRegistration = {
  ...(grammar as unknown as LanguageRegistration),
  name: "compmd",
  embeddedLangs: [...EMBEDDED],
};

/** An interpolation's scopes, which GitHub's themes leave in the text's colour (`variable.other`). */
const INTERPOLATION = ["punctuation.section.interpolation.compmd", "variable.other.interpolation.compmd"];

/** `theme` with an interpolation coloured as GitHub colours a constant, so `{{md.doc.title}}` stands out in its text. */
export function withInterpolation(theme: ThemeRegistration): ThemeRegistration {
  const foreground = theme.type === "dark" ? "#79B8FF" : "#005CC5";
  return { ...theme, tokenColors: [...(theme.tokenColors ?? []), { scope: INTERPOLATION, settings: { foreground } }] };
}

/** GitHub's light and dark themes, as every highlighter of CompMD's uses them, each with an interpolation's colour. */
export async function githubThemes(): Promise<[light: ThemeRegistration, dark: ThemeRegistration]> {
  const [light, dark] = await Promise.all([import("@shikijs/themes/github-light"), import("@shikijs/themes/github-dark")]);
  return [withInterpolation(light.default), withInterpolation(dark.default)];
}

/**
 * `code` of a `compmd` block as the grammar reads it: a definition's signature and body (a `---` line past the first,
 * after no frontmatter) inside a definition fence, whose first and last lines the highlighter drops (`fenced` is then true); an example, a
 * CompMD document, as it is.
 *
 * @example
 * asWritten("params:\n  a: string\n---\n**{{a}}**"); // { code: "```compmd component=it\nparams:…\n```", fenced: true }
 */
export function asWritten(code: string): { code: string; fenced: boolean } {
  const lines = code.split("\n");
  // A document's frontmatter starts at its first line; a definition's `---` ends its signature.
  if (lines[0] === "---" || lines.indexOf("---", 1) === -1) return { code, fenced: false };
  const longest = Math.max(0, ...lines.map((line) => /^\s*(`+)/.exec(line)?.[1]?.length ?? 0));
  const fence = "`".repeat(Math.max(3, longest + 1));
  return { code: `${fence}compmd component=it\n${code}\n${fence}`, fenced: true };
}
