+++
id = "01a23af9-25c9-76b2-96bc-9d007b8009d6"
number = 308
title = "The wireframe pack’s grammars: TextMate and tree-sitter, in compmd.languages"
status = "approved"
tasks = ["CMD-540"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T08:15:36Z
updated = 2026-12-03T08:47:44Z
+++

The wireframe pack ships grammars of its own language, as the Mermaid pack does (CMD-22). Both are written here from LANGUAGE.md's grammar.

- `grammars/wireframe.tmLanguage.json` (`source.wireframe`) scopes each line's parts:
  - a part's name (`entity.name.tag`) and its strings, with their `\n`, `\"` and `\\` escapes;
  - attributes (key, `=`, and the value as a string, number, range or bare word), flags, numbers with units, ranges;
  - the trailing `:` and comments.
- `grammars/tree-sitter-wireframe/`:
  - `grammar.js`: lines of parts with their arguments; the nesting stays the parser's;
  - `queries/highlights.scm`, and `tree-sitter.json`;
  - built to `grammars/tree-sitter-wireframe.wasm` (3.9 KB) with CLI 0.27.2, the grammars repo's. The generated `src/` isn't kept. The README gives the two commands to build it again.
- `package.json`:
  - `compmd.languages`: `id: wireframe`, both grammars, `.wireframe`;
  - only the two grammar files and the query are published;
  - version 0.4.0 (also in `versions.json` and `export.version`), with its line in the README beside *In editors*.
- `test/grammars.test.ts`:
  - every kind of line and argument gets its TextMate scope (via vscode-textmate and Oniguruma) and its tree-sitter capture (via web-tree-sitter 0.27.2 with the query);
  - every example of LANGUAGE.md and the demo parses with no error, each part's name a tag on every line.
- `eslint.config.js` leaves the tree-sitter source alone: it's the CLI's DSL, not the pack's code.
- Lockfile: vscode-oniguruma, vscode-textmate and web-tree-sitter (new) for the pack's tests. None has install scripts.
- Checked: `pnpm --dir compmd-packs/wireframe test` (its build checks `compmd.languages`) and lint, plus `cargo make pack-versions`.

Releasing 0.4.0 is `cargo make release-packs` after a push, on your go.
