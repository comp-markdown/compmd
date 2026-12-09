+++
id = "01a23a41-5e80-722a-b304-3197a722373a"
number = 294
title = "The Mermaid pack ships its grammars for editors, in compmd.languages"
status = "approved"
tasks = ["CMD-22"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T04:54:52Z
updated = 2026-12-03T05:00:42Z
+++

The Mermaid pack ships Mermaid's grammars (mermaid 0.4.0), as content-languages.md's first example. `compmd.languages` itself and its check (`npm-packages/pack/src/languages.ts`, its tests, the companion §2) were already in; this adds the pack's grammars, which the check now passes on.

- **TextMate**: [vscode-mermaid-syntax-highlight](https://github.com/bpruitt-goddard/vscode-mermaid-syntax-highlight), MIT, last pushed 2026-09-13, 129 stars; the grammar Shiki ships. Taken as JSON from tm-grammars 1.32.22 (upstream commit `8b62f487`), unmodified. Its scope is `markdown.mermaid.codeblock`.
- **tree-sitter**: [monaqa/tree-sitter-mermaid](https://github.com/monaqa/tree-sitter-mermaid), MIT, the one nvim-treesitter uses; last pushed 2024-04-22, so not recently maintained, but the only MIT one in use. Not on npm: its committed parser built with `tree-sitter build --wasm` at commit `90ae195b`, unmodified, 200 KB.
- `grammars/THIRD-PARTY-NOTICES.md`: where each comes from, with its licence. `package.json`: the entry (`id: mermaid`, both grammars, `aliases: [mmd]`, `extensions: [.mmd, .mermaid]`), `grammars` published. README: an *In editors* section, the licences, the release line. Version 0.4.0 in versions.json, package.json and the export.
- Checked: `compmd-pack build` (the publish check, with `compmd.languages`), the pack's tests in Chrome and WebKit, `cargo make pack-versions`.

Worth a look: whether tree-sitter-mermaid's age is acceptable, and the tree-sitter grammar's rebuild being by hand (no script; the notice records the commit).
