# CompMD for VS Code

`vscode-compmd`, the [VS Code](https://code.visualstudio.com) extension for [CompMD](https://compmd.dev), Markdown with
components ([editor support](../../docs/editor-support.md), decision 6):

- **The language** *CompMD* for `.comp.md` files, coloured by CompMD's TextMate grammar (`@compmd/textmate`, from
  [`comp-markdown/compmd-grammars`](https://github.com/comp-markdown/compmd-grammars)). YAML and TOML frontmatter, JSON
  params and an expression's CEL are coloured as their languages.
- **The language server**, `compmd-lsp`: diagnostics, completion, hover, signature help, go to definition, rename,
  symbols, folding, formatting, semantic tokens and code actions, the refactorings among them.
- **A pack's own grammars**: a block a pack renders (a ```` ```mermaid ```` block, with `@comp-markdown/mermaid`) is
  coloured by the grammar the pack ships (`compmd.languages`, [content languages](../../docs/content-languages.md)),
  merged into the server's semantic tokens.
- **The preview in the browser**: the button in the editor's title bar, or *CompMD: Open Preview in the Browser*.

## The language server

The extension runs `compmd-lsp --stdio`: the one its setting `compmd.server.path` names, else the binary it ships for
your platform (each platform's package has its own), else `compmd-lsp` on your `PATH` (`npm i -g @compmd/lsp`, or
`cargo install compmd-lsp`).

## Check

`cargo make vscode-check`, in `comp-markdown/compmd`: builds `compmd-lsp` and the extension, then runs
[`test/check.ts`](test/check.ts) in your VS Code (macOS's place, or `cargo make vscode-check <VS Code's executable>`),
with a profile and extensions folder of its own, on a temporary workspace: the language, the server's semantic tokens,
a Mermaid block coloured by its pack's grammar, and the preview's command. It opens a VS Code window for a few seconds,
and isn't part of `cargo make ci`.

## Try it

`cargo make vscode-interactive` builds `compmd-lsp` and the extension and opens VS Code
([`test/interactive.ts`](test/interactive.ts)) with the extension from this folder and a profile of its own, on a
temporary workspace with the Mermaid pack and a sample document, `notes.comp.md`.

## Development

```sh
pnpm --dir editors/vscode build    # dist/extension.cjs, dist/onig.wasm and syntaxes/compmd.tmLanguage.json
pnpm --dir editors/vscode test     # the server's command, the token types, the block grammars and the tokens' merge
pnpm --dir editors/vscode lint     # the type check
```

## Publishing

One package per platform, with that platform's `compmd-lsp` in it, which the Marketplace and Open VSX take per
platform (editor-support.md, decision 9): `node scripts/package.ts <target> <compmd-lsp binary>`, after the build,
writes the `.vsix`. The extension is developed here; `comp-markdown/vscode-compmd` is this folder's history split out,
pushed with the maintainer's go, as `zed-compmd` is. Publishing to the Marketplace and Open VSX is the maintainer's
step.

## License

Apache License 2.0.
