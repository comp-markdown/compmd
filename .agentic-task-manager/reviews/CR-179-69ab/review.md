+++
id = "01a21ad4-48b5-7571-a7de-8490429069ab"
number = 179
title = "The language server’s drawing plan"
status = "approved"
tasks = ["CMD-439"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T02:27:29Z
updated = 2026-11-27T06:44:44Z
+++

T2 of the approved design (docs/editor-rendering.md, decisions 1 to 6 and 11): the language server's drawing plan. The README's new section, *The drawing plan*, is the contract the renderers (CMD-444, CMD-445, CMD-447) build on: read it first.

## What to look at

- **The messages:** the client's `experimental.compmd.drawing: { primitives, refreshSupport }`; the server's `experimental.compmd.drawing: {}` only then; `compmd/drawing` (`{ textDocument, range }` → `{ version, marks }`, `null` for a document not open); `compmd/drawing/refresh`, a server request only to a client with `refreshSupport`.
- **Marks:** the six primitives by `kind`, lines from 0, `reveal: {first, last}` only on marks that stand for text (hide, replace, and the `line`/`insert` in place of hidden text); decorations never give way.
- **Each element and its fallback** (the README's table): headings, fenced code (language on a `line` above, or on the fence by `replace`, or only the backticks hidden), inline code, rules, bullets by depth, checkboxes, quotes and alerts, tables (whole table revealed), containers as boxes (`┌─ name {params} ───`, `├─ slot ───`, `└─────`, a `│ ` prefix, or an `insert` at the box's column inside a list or a quote), leaves, the frontmatter's `md` key. Images, math, HTML and definitions are left as written. A last pass drops any mark of a primitive the client didn't declare.
- **Settings** under `compmd.render` (decision 6): `enabled`, a switch per element with its options, `glyphs` and `glyph`, `reveal` (line, element, off); `markdownFiles` and `markdown.enabled` defined without behaviour (CMD-440). A change sends a refresh.

## Judgment calls

1. The plan is always of the server's current text; the request's version isn't checked, the client drops an older plan.
2. `fill` only on `line`, as the design's table has it: a container's borders and a rule are a whole-line `hide` with a `line` above standing in its place (Neovim: `virt_lines` beside `conceal_lines`).
3. The refresh compares a layout of the elements that span lines, and each table's header pipes, shifted by the lines the change added or removed; it may refresh more than needed, never less.
4. Markdown's markers (`#`s, fences, `>`, `[!TYPE]`, `[ ]`, pipes) are read from the line's text at the node's position; CompMD's params from the processor's tokens. No processor API was added.
5. Glyphs: unicode headings `◉ ◎ ○ ◆ ◇ ·`, ASCII the `#`s, Nerd Font icons as render-markdown's plus a small table of language icons (its codepoints are worth a look); widths count code points.

## Checks

`cargo make ci` green (232 s; packages 180 s, coverage 41 s), lines 99.04%; 211 unit tests in `compmd-lsp`.
