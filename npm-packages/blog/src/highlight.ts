// Code highlighted at build time by Shiki, in GitHub's light and dark themes (docs/blog-tool.md, decision 5), in the
// page the renderer drew: each code block's `<code>` gets Shiki's lines, its `<pre>` Shiki's colours. A built page is
// HTML of its own, with a `style` attribute per token and Shiki's dark colours in custom properties, which the
// renderer's own highlighting, for a live page, doesn't write.
//
// Markdown and CompMD are highlighted by CompMD's TextMate grammar (`@compmd/textmate`, through
// `@compmd/sandbox/grammar`), which shows a document's frontmatter, a definition's signature and every CompMD construct.

import { asWritten, COMPMD, githubThemes } from "@compmd/sandbox/grammar";
import { bundledLanguages, createHighlighter, type BundledLanguage, type Highlighter } from "shiki";

const THEMES = { themes: { light: "github-light", dark: "github-dark" }, defaultColor: "light" } as const;
const MARKDOWN = new Set(["md", "markdown", "compmd"]);

/** The class the renderer gives a code block's `<code>` for its fence language, before the language. */
const LANGUAGE = "language-";

/** A highlighter, and the languages it should load before a render that uses them. */
export interface Highlight {
  /** Highlights the code blocks of a rendered page, `root`: a block in a language not loaded keeps its text as it is. */
  highlight(root: HTMLElement): void;
  /** Loads `languages`, fence languages as written, those Shiki has. */
  load(languages: Iterable<string>): Promise<void>;
}

/**
 * Shiki's name of a fence language it has: its own names and aliases (`ts`, `sh`). The language is the post's word, so
 * only Shiki's own keys count, never what every object inherits (`constructor`, audit S13).
 */
const known = (language: string): BundledLanguage | undefined => (Object.hasOwn(bundledLanguages, language) ? (language as BundledLanguage) : undefined);

/** Shiki's `<pre>` for `code`: its class and style, and its `<code>`'s content. */
function parts(shiki: Highlighter, code: string, lang: string): { style: string; lines: string } {
  const html = shiki.codeToHtml(code, { lang, ...THEMES });
  return { style: /<pre[^>]*style="([^"]*)"/.exec(html)?.[1] ?? "", lines: /<code>([\s\S]*)<\/code>/.exec(html)?.[1] ?? "" };
}

let shared: Promise<Highlight> | undefined;

/**
 * The highlighter, one for every build in the process (`cblo dev` builds for each request); it loads Markdown's
 * grammars once, and each other language when a post first needs it.
 */
export function highlighter(): Promise<Highlight> {
  shared ??= createHighlight();
  return shared;
}

/** A new highlighter. */
async function createHighlight(): Promise<Highlight> {
  const shiki: Highlighter = await createHighlighter({ themes: await githubThemes(), langs: ["markdown", "yaml", "toml", "json", COMPMD] });
  const loaded = new Set(shiki.getLoadedLanguages());
  const write = (target: HTMLElement, { style, lines }: { style: string; lines: string }) => {
    target.innerHTML = lines;
    const pre = target.parentElement;
    if (pre?.tagName === "PRE") {
      pre.classList.add("shiki");
      pre.setAttribute("style", style);
    }
  };
  const highlight = (code: string, language: string, target: HTMLElement) => {
    if (MARKDOWN.has(language)) {
      // A definition's signature and body are read in a fence, whose first and last lines are dropped.
      const written = language === "compmd" ? asWritten(code) : { code, fenced: false };
      const { style, lines } = parts(shiki, written.code, "compmd");
      write(target, { style, lines: written.fenced ? lines.split("\n").slice(1, -1).join("\n") : lines });
      return;
    }
    const lang = known(language);
    if (lang !== undefined && loaded.has(lang)) write(target, parts(shiki, code, lang));
  };
  return {
    highlight(root) {
      for (const target of root.querySelectorAll<HTMLElement>("pre > code")) {
        const language = [...target.classList].find((name) => name.startsWith(LANGUAGE))?.slice(LANGUAGE.length) ?? "";
        highlight(target.textContent, language, target);
      }
    },
    async load(languages) {
      for (const language of languages) {
        const lang = known(language);
        if (lang === undefined || loaded.has(lang) || MARKDOWN.has(language)) continue;
        await shiki.loadLanguage(lang);
        for (const name of shiki.getLoadedLanguages()) loaded.add(name);
      }
    },
  };
}
