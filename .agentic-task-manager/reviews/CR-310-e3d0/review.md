+++
id = "01a23b3d-151e-7498-b91f-d93d59d1e3d0"
number = 310
title = "A VS Code extension: the language, the server, a pack’s grammars for its blocks, the preview"
status = "approved"
tasks = ["CMD-25"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T09:29:48Z
updated = 2026-12-03T09:40:04Z
+++

The VS Code extension, in `editors/vscode/` as the other editors are. `cargo make vscode-check` passes on your machine.

**The extension**
- The language `compmd` (`.comp.md`), coloured by `@compmd/textmate` 0.3.0's grammar. `scripts/build.ts` builds it into `syntaxes/`.
- Frontmatter, JSON params and CEL are embedded as their languages.
- The client starts `compmd-lsp --stdio`. Which binary: the `compmd.server.path` setting, else the one shipped in the platform's package (`server/`), else the one on the `PATH` (`server-command.ts`).
- *Open Preview in the Browser*: a button in the title bar and a command. It runs the server's `compmd.preview`.
- `compmd.renameAt`: renames the name an extraction just wrote (CMD-35's refactorings).
- A pack's blocks:
  - the extension asks the server for `compmd/blocks`;
  - it tokenizes each block that has a pack TextMate grammar with vscode-textmate and Oniguruma (`block-grammars.ts`, `token-types.ts`);
  - it merges those tokens into the server's semantic tokens over the block's lines (`semantic-tokens.ts`).
- `scripts/package.ts <target> <binary>` packages one `.vsix` per platform, with that platform's `compmd-lsp` in it (vsce, pinned, fetched with `pnpm dlx`).
- README and LICENSE (Apache-2.0).

**Server changes it needs**
- `compmd/blocks` now also gives each block's pack TextMate grammar, as a path on this machine (`blocks.rs`).
- The semantic token legend gets the types a grammar's scopes map to: keyword, comment, number, function, regexp, class, enumMember (`semantic_tokens.rs`, with tests).

**A design point to confirm: decision 7 in `docs/content-languages.md` (new, marked proposed)**
- Decision 4 said the extension *embeds* each imported pack's grammar. VS Code reads an extension's grammars only from its manifest, at install time, so that can't work for a pack the document imports.
- What's built instead: the server names the grammar, the extension tokenizes the block with it, and the result goes into the semantic tokens.
- Decision 4 now points to decision 7. Approving this review approves decision 7; or tell me to change it.

**Checked**
- `pnpm --dir editors/vscode lint` and `test` (7 tests).
- `cargo test -p compmd-lsp`.
- `cargo make vscode-check` (yours): the language, the semantic tokens, a Mermaid block by its pack's grammar, the preview command.

**Not done here (your steps, per the task note)**
- Creating `comp-markdown/vscode-compmd` and pushing this folder's history to it, on your go.
- Publishing to the Marketplace and Open VSX.
