+++
id = "01a239c2-e473-7031-ab3b-d84da77b8360"
number = 293
title = "The TextMate grammar, generated from syntax/, in compmd-grammars"
status = "approved"
tasks = ["CMD-21"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T02:36:43Z
updated = 2026-12-03T04:58:25Z
+++

The TextMate grammar, in the grammars submodule (`grammars/compmd-grammars`, commit 174a647 there, not pushed; this repository's pointer is committed once it is pushed, as AGENTS.md says). Its files are reviewed in the submodule:

- `textmate/grammar.js`: the grammar, built from `syntax/patterns.js` and each token's scope in `syntax/tokens.json`, on VS Code's Markdown grammar (`text.html.markdown`), its scope `text.html.markdown.compmd`. CompMD's syntax comes in as injections into Markdown's text (lists, quotes, headings), never into code, raw blocks or embedded languages: component lines (at most 3 spaces in), inline components, fallbacks with code spans and brackets kept whole, params of every form, strings with escapes and interpolation, expressions (with a small CEL colouring), JSON by the JSON grammar, interpolation, wiki links, Pandoc math with balanced braces, the frontmatter's `md` key in YAML and TOML, definitions (info params, signature as YAML, `---`, body as CompMD) and ```` ```compmd ```` examples (CMD-37's ask).
- `textmate/generate.js` writes `compmd.tmLanguage.json`; `tests/textmate.js` checks it is current, then runs the shared test set with `vscode-textmate` and Oniguruma (VS Code's own), Markdown and the embedded grammars from `tm-grammars`: 121 of 121 spans, plus 4 places that must stay uncoloured (code spans, fenced and indented code, a colon after a letter). Tree-sitter and Lezer still 121 of 121.
- `@compmd/textmate` is `private` for now: publishing it with the others needs the release workflow and an npm placeholder (a follow-up, with the maintainer).

Worth a look: the README's limits (a TextMate grammar reads a line at a time).
