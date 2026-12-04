# CompMD for Zed

`zed-compmd`, the [Zed](https://zed.dev) extension for [CompMD](https://compmd.dev), Markdown with components
([editor support](https://github.com/comp-markdown/compmd/blob/main/docs/editor-support.md), decision 6). It wires CompMD's tree-sitter grammars and its language
server into Zed, and adds nothing of its own:

- **The languages**: *CompMD* for `.comp.md` files, its inline grammar (*CompMD-Inline*) and *CEL* for the
  expressions, both hidden and only injected into CompMD, each a grammar of
  [`comp-markdown/compmd-grammars`](https://github.com/comp-markdown/compmd-grammars) at its release `v0.4.0`
  (`extension.toml`).
- **Highlights, injections, brackets and the outline** (`languages/`): the grammars' own queries with Zed's capture
  names. YAML and TOML frontmatter, JSON params, HTML and a fenced block's language are injected as Zed's languages,
  if Zed has them; an expression is CEL.
- **The language server**, `compmd-lsp`: diagnostics, completion, hover, go to definition, document symbols, semantic
  tokens and code actions. The preview opens from the code action *Open preview*: Zed's extensions can't add a
  command.
- **Markdown files too**: the server also attaches to Zed's *Markdown* (below).

## Markdown files

The server serves `.md` files as well as `.comp.md` ones, beside Zed's own Markdown language, whose highlighting stays
([a document drawn in the editor](https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md),
decision 13). It reads a `.md` file as the spec does: with an `md` key in its frontmatter it is CompMD, and gets
everything a `.comp.md` file does. Without one it is CommonMark and GFM, where `:::`, `{…}` and `{{…}}` stay text, and
it gets only what Markdown has:

- tables aligned when formatted and as they are typed, and code actions on their rows and columns;
- folding and the outline;
- links and headings across the project: go to definition, references, hover, completion of paths and anchors, rename,
  and a warning for a broken link;
- the preview (*Open preview*), which renders it as CommonMark and GFM with its code highlighted;
- *Read as CompMD*, a code action that adds `md.version: 1` to its frontmatter.

Zed doesn't draw a document in place, so nothing is drawn. If you also use the Marksman extension, its links and
headings repeat the server's: turn one off. To turn Markdown files off, or any other of the server's settings (its
README lists them), set them in Zed's `settings.json`:

```json
{
  "lsp": {
    "compmd-lsp": {
      "settings": {
        "markdown": { "enabled": false }
      }
    }
  }
}
```

The extension gives the server these as its `compmd` settings, when it starts and whenever they change.

## The language server

The extension starts `compmd-lsp --stdio`. It takes the one on your `PATH` (`npm i -g @compmd/lsp`, or
`cargo install compmd-lsp`); without one, it downloads the binary for your platform from CompMD's latest release on
GitHub, into the extension's own folder, and keeps it only when its SHA-256 is the release's (`SHA256SUMS`). A new
release replaces it the next time Zed starts the server.

## Install

Until it is listed in Zed's extensions: `zed: install dev extension`, and choose this folder (Zed builds it, with
Rust's `wasm32-wasip2` target: `rustup target add wasm32-wasip2`).

## Check

`cargo make zed-check`, in `comp-markdown/compmd`: Zed builds an extension and compiles its queries itself, and has no
headless mode, so [`test/check.ts`](https://github.com/comp-markdown/compmd/blob/main/editors/zed/test/check.ts) does
what it would. It runs the Rust part's tests (the release's
names and sums), builds it for `wasm32-wasip2` as Zed does, and compiles each query against its grammar with the
tree-sitter CLI on a sample document, checking the captures CompMD's spans get (a component's name `@tag`, a param's
key `@attribute`, an interpolation's path `@variable`, a wiki link's parts, an expression injected as CEL). It needs
Rust's `wasm32-wasip2` target and the grammars' tree-sitter CLI (`pnpm install` in `grammars/compmd-grammars`). It
isn't part of `cargo make ci`.

## Try it

`cargo make zed-interactive`, in `comp-markdown/compmd`, builds `compmd-lsp` and opens Zed
([`test/interactive.ts`](https://github.com/comp-markdown/compmd/blob/main/editors/zed/test/interactive.ts)) on a
temporary workspace with a sample document, whose `.zed/settings.json` names the local server, so Zed runs it rather
than a release's. The first time, install the extension from Zed: the command palette, `zed: install dev extension`,
and this folder; Zed builds it and fetches the grammars. Then, in `notes.comp.md`:

1. the status bar names the language *CompMD*, and `card`, `title`, `{{md.doc.title}}` and `badge` have their colours;
2. `missing` is underlined, the server's diagnostic;
3. a hover on `card` shows its documentation, and the outline (`outline: toggle`) lists the heading and `card`;
4. the code actions (`editor: toggle code actions`) offer *Open preview*, which opens the document in the browser.

And in `tides.md`, a Markdown file: the status bar names *Markdown* and `::: stays text` has no diagnostic; `#gone` is
underlined as a broken link; `editor: format` aligns the table, and the code actions offer the table's and *Read as
CompMD*.

After a change to the extension, `zed: rebuild dev extension` (or *Rebuild* in the extensions view) builds it again.

## Development

In `comp-markdown/compmd`:

```sh
cargo test --manifest-path editors/zed/Cargo.toml                                  # the release's names and sums
cargo build --release --target wasm32-wasip2 --manifest-path editors/zed/Cargo.toml   # what Zed builds
cargo clippy --target wasm32-wasip2 --manifest-path editors/zed/Cargo.toml -- -D warnings
```

## Publishing

The extension is developed in `comp-markdown/compmd`, in its `editors/zed/` folder; `comp-markdown/zed-compmd` is that
folder's history split out and pushed as its `main`, with the maintainer's go, as `compmd.nvim` is:

```sh
git subtree split --prefix=editors/zed --branch zed-compmd
git push git@github.com:comp-markdown/zed-compmd.git zed-compmd:main
```

Zed's extension registry lists it from a pull request to `zed-industries/extensions`, the maintainer's step.

## License

Apache License 2.0.
