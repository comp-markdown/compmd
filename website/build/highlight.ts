// Code highlighted at build time by Shiki, in GitHub's light and dark themes, for the spec page.
//
// Markdown and CompMD examples are highlighted by CompMD's TextMate grammar (`@compmd/textmate`, through
// `@compmd/sandbox/grammar`), which shows a document's frontmatter, a definition's signature and every CompMD construct.
import { asWritten, COMPMD, githubThemes } from "@compmd/sandbox/grammar";
import { createHighlighter } from "shiki";
import { ABNF } from "./grammars.ts";

/** Highlights `code` written in the fence language `language`; `undefined` for a language it doesn't highlight. */
export type Highlight = (code: string, language: string) => string | undefined;

/** Fence languages as Shiki names them. */
const LANGUAGES: Record<string, string> = {
  md: "compmd",
  markdown: "compmd",
  compmd: "compmd",
  yaml: "yaml",
  js: "javascript",
  ts: "typescript",
  json: "json",
  sh: "shellscript",
  svelte: "svelte",
  abnf: "abnf",
};

const THEMES = { themes: { light: "github-light", dark: "github-dark" }, defaultColor: "light" } as const;

/** `html`, Shiki's `<pre>`, without its `<code>`'s first and last lines: a definition's fence. */
function unfenced(html: string): string {
  return html.replace(/<code>([\s\S]*)<\/code>/, (_, lines: string) => `<code>${lines.split("\n").slice(1, -1).join("\n")}</code>`);
}

/** The highlighter; it loads its grammars once. */
export async function highlighter(): Promise<Highlight> {
  const shiki = await createHighlighter({
    themes: await githubThemes(),
    langs: ["markdown", "yaml", "toml", "javascript", "typescript", "json", "shellscript", "svelte", ABNF, COMPMD],
  });
  return (code, language) => {
    const lang = LANGUAGES[language];
    if (lang === undefined) return undefined;
    const written = language === "compmd" ? asWritten(code) : { code, fenced: false };
    const html = shiki.codeToHtml(written.code, { lang, ...THEMES });
    return written.fenced ? unfenced(html) : html;
  };
}
