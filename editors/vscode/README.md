# CompMD for VS Code

`vscode-compmd`, the [VS Code](https://code.visualstudio.com) extension for [CompMD](https://compmd.dev), Markdown with
components ([editor support](https://github.com/comp-markdown/compmd/blob/main/docs/editor-support.md), decision 6):

- **The language** *CompMD* for `.comp.md` files, coloured by CompMD's TextMate grammar (`@compmd/textmate`, from
  [`comp-markdown/compmd-grammars`](https://github.com/comp-markdown/compmd-grammars)). YAML and TOML frontmatter, JSON
  params and an expression's CEL are coloured as their languages.
- **The language server**, `compmd-lsp`: diagnostics, completion, hover, signature help, go to definition, rename,
  symbols, folding, formatting, semantic tokens and code actions, the refactorings among them.
- **A pack's own grammars**: a block a pack renders (a ```` ```mermaid ```` block, with `@comp-markdown/mermaid`) is
  coloured by the grammar the pack ships (`compmd.languages`, [content languages](https://github.com/comp-markdown/compmd/blob/main/docs/content-languages.md)),
  merged into the server's semantic tokens.
- **The preview in the browser**: the button in the editor's title bar, or *CompMD: Open Preview in the Browser*.
- **The document drawn in place** ([a document drawn in the editor](https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md)), below.
- **Markdown files too**, below.

## The drawing

The language server plans how a document is drawn, and the extension draws the plan with VS Code's decorations: a
heading's `#`s as its level's marker and the line in its colour, list bullets and checkboxes as glyphs, quotes and
alerts with their bars, tables with their borders and their cells padded, code blocks' fences set back, a container's
lines with a `│` gutter, a component's name in its colour and its params set back, the frontmatter set back. The line
the cursor is on shows its text as written (`compmd.render.reveal`: `line`, `element` or `off`). A table's cells are
padded with the values shown beside its interpolations (inlay hints, `editor.inlayHints.enabled`) counted; VS Code draws
the space before a hint narrower than a character, so such a row ends about half a character short for each value in it.

VS Code has no way to draw a line of its own, so nothing is drawn on one: a code block's language goes on its fence
instead. Hiding text (a heading's `#`s, a bullet replaced by its glyph) is done with CSS in a decoration, which VS Code
doesn't document and may change in a release; `compmd.render.vscodeHiding` (on) turns it off, and the drawing then
only colours and adds text.

Each style is a theme colour, `compmd.heading1` to `compmd.heading6`, `compmd.component`, `compmd.param` and the
rest (the *Contributions* list in the extensions view), which a theme or your `workbench.colorCustomizations`
changes. `compmd.render.enabled` turns the drawing off, and the server's `render` settings turn each element on or
off ([its README](https://github.com/comp-markdown/compmd/blob/main/crates/lsp/README.md)).

## Markdown files

The server serves `.md` files as well as `.comp.md` ones, beside VS Code's own Markdown support, whose highlighting
and preview stay ([a document drawn in the editor](https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md), decision 13). It reads a `.md`
file as the spec does: with an `md` key in its frontmatter it is CompMD, and gets everything a `.comp.md` file does.
Without one it is CommonMark and GFM, where `:::`, `{…}` and `{{…}}` stay text, and it gets Markdown's features: the
drawing, tables aligned as they are typed and their code actions, links and headings, the preview in the browser, and
*Read as CompMD*, which adds `md.version: 1` to its frontmatter.

What VS Code's own Markdown support does too, so you may turn one of the two off:

| Ours | VS Code's own | To keep one |
|---|---|---|
| completion of link paths and headings | the same | `compmd.links.enabled: false`, or `markdown.suggest.paths.enabled: false` |
| go to definition and references for links and headings, rename of headings and files | the same | `compmd.links.enabled: false`, or VS Code's stay beside ours |
| broken-link warnings | `markdown.validate.enabled` (off by default) | leave VS Code's off, or `compmd.links.enabled: false` |
| folding and the outline | the same | both stay; they agree |
| the preview in the browser | its preview beside the text | both stay |

`compmd.markdown.enabled: false` turns `.md` files off altogether, and `compmd.render.markdownFiles: false` only their
drawing, for another extension's.

## The language server

The extension runs `compmd-lsp --stdio`: the one its setting `compmd.server.path` names, else the binary it ships for
your platform (each platform's package has its own), else `compmd-lsp` on your `PATH` (`npm i -g @compmd/lsp`, or
`cargo install compmd-lsp`).

In a folder VS Code doesn't trust yet (Restricted Mode), `.comp.md` files keep their highlighting, but the language
server doesn't run on the folder's files. So completion, diagnostics, the drawing and the preview are off, and the first
CompMD file you open says so, with a button to trust the folder. Once you trust it, they turn on.

## Check

`cargo make vscode-check`, in `comp-markdown/compmd`: builds `compmd-lsp` and the extension, then runs
[`test/check.ts`](test/check.ts) in your VS Code (macOS's place, or `cargo make vscode-check <VS Code's executable>`),
with a profile and extensions folder of its own, on a temporary workspace: the language, the server's semantic tokens,
a Mermaid block coloured by its pack's grammar, the preview's command, and the drawing (a heading's `#`s hidden and
its marker drawn, a bullet's glyph, a container's gutter). It opens a VS Code window for a few seconds,
and isn't part of `cargo make ci`.

## Try it

`cargo make vscode-interactive` builds `compmd-lsp` and the extension and opens VS Code
([`test/interactive.ts`](test/interactive.ts)) with the extension from this folder and a profile of its own, on a
temporary workspace with the Mermaid pack and a sample document, `notes.comp.md`.

## Development

```sh
pnpm --dir editors/vscode build    # dist/extension.cjs, dist/onig.wasm and syntaxes/compmd.tmLanguage.json
pnpm --dir editors/vscode test     # the server's command, the token types, the block grammars, the tokens' merge, the drawing's decorations and colours
pnpm --dir editors/vscode lint     # the type check
```

## Publishing

The extension is published as `comp-markdown.compmd`, on the VS Code Marketplace and on Open VSX, one package per
platform with that platform's `compmd-lsp` in it: the release of `compmd-lsp` that `package.json`'s `compmdLsp`
names. `node scripts/package.ts <target> <compmd-lsp binary>`, after the build, writes one package.

A release is a tag `vscode-v<version>`, the version in `package.json`, in `comp-markdown/compmd`:
`.github/workflows/release-vscode.yml` checks and builds the extension, downloads `compmdLsp`'s six binaries from its
GitHub release and checks them against its `SHA256SUMS`, packages them, and publishes the six packages to the
Marketplace and to Open VSX, each by its trusted publishing (the environments `vscode-marketplace` and `open-vsx`), each
once the maintainer approves its environment. Run by hand, the workflow is a dry run. Version 0.1.0 was uploaded by
hand.

The extension is developed here; `comp-markdown/vscode-compmd` is this folder's history split out, pushed with the
maintainer's go:

```sh
git subtree split --prefix=editors/vscode --branch vscode-compmd
git push git@github.com:comp-markdown/vscode-compmd.git vscode-compmd:main
```

## License

Apache License 2.0.
