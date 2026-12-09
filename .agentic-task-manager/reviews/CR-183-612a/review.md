+++
id = "01a21be7-b3fb-7424-97ad-61174f54612a"
number = 183
title = "Markdown files in the language server"
status = "approved"
tasks = ["CMD-440"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T07:28:19Z
updated = 2026-11-27T07:42:58Z
+++

T3 of the approved design (decision 13): `.md` files read as spec section 2 reads them, with Markdown's features only when they aren't CompMD.

## What to look at

- **The processor: `ParseOptions::markdown`** (a new public field; struct literals now need `..ParseOptions::default()`). The file is opened as plain Markdown: CompMD only when its frontmatter, or the host's metadata, has an `md` key. Otherwise the document is parsed as CommonMark and GFM, as for F001 and F033, with no settings and no diagnostics (a W111 or W115 would be CompMD's). Examples inside such a file are parsed as CompMD, whatever holds them. An edit that writes or removes the `md` key parses the whole document again, so it switches either way.
- **`Processor<Expanded>::is_compmd()`**, and **no hints or tokens in a document that isn't CompMD**: `hint_at`, `signature_at`, `definition_at` and `tokens()` read the line's text again, so `::: box` in plain text gave a component's hint and tokens. That held for F001 and F033 documents too. One token test, and the grammars' shared case *TOML frontmatter's md keys*, had an invalid TOML frontmatter (`[md]` after `md.version`, F033) and expected `md` tokens. Both now have valid TOML (`md.lang = "en"`), with the same three tokens, and the processor's test has the F033 case expecting none. The shared case and its tree-sitter corpus copy are in `compmd-grammars`, in a commit of their own there (below).
- **The WebAssembly request's `markdown`**, and the server's page request carries it, so the preview renders a plain `.md` file as CommonMark and GFM.
- **The server:** `.md` (not `.comp.md`, any case) is opened as Markdown (`markdown_file.rs`). A plain one has no CompMD diagnostics, completion, hover, definition, signature help, tokens or inlay hints (all from the processor, which gives none), and its code actions are the table actions, *Read as CompMD* and *Open preview*. The drawing, tables, folding and symbols work as for any document.
- ***Read as CompMD*** (`refactor.rewrite`): `md:\n  version: 1` at the end of a YAML frontmatter, `[md]\nversion = 1` at the end of a TOML one, or a new YAML frontmatter. Not offered when the frontmatter doesn't read.
- **Settings:** `markdown.enabled` off: `.md` files get `null` for every request and empty diagnostics, live; switching it reprocesses them and asks for the drawing and the inlay hints again. `render.markdownFiles` off: their plan has no marks.

## For later tasks

The packages' READMEs (saying `.md` files are served, and how to turn it off) are in the renderer tasks, CMD-444 and CMD-445. A conformance case for a `.md` input would need §13.2's case format to name a file other than `input.comp.md`; that is a spec change, so I left it out. Tell me if you want one.

## Tests

Processor: the parse rule (no frontmatter, the author's keys only, YAML and TOML `md`, host metadata), an edit adding and removing `md`, the `is_compmd` example with hints and tokens. Server: the protocol (a plain file's diagnostics and hover, a `.md` with `md`, the setting off and on live, a `.comp.md` with it off), the code actions, the drawing with `markdownFiles`. WebAssembly: the request's `markdown`.

## Checks

`cargo make ci` green (322 s; packages 242 s, coverage 46 s), lines 99.06%; the grammars' tests green (tree-sitter, Lezer, the shared spans). `compmd-grammars` has the commit 04ebd60, not pushed; this commit points to it, so it is pushed first.
