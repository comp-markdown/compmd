# CompMD for Zed

`zed-compmd`, the [Zed](https://zed.dev) extension for [CompMD](https://compmd.dev), Markdown with components
([editor support](../../docs/editor-support.md), decision 6). It wires CompMD's tree-sitter grammars and its language
server into Zed, and adds nothing of its own:

- **The languages**: *CompMD* for `.comp.md` files, its inline grammar (*CompMD-Inline*, hidden) and *CEL* for the
  expressions, each a grammar of [`comp-markdown/compmd-grammars`](https://github.com/comp-markdown/compmd-grammars)
  at its release `v0.2.0` (`extension.toml`).
- **Highlights, injections, brackets and the outline** (`languages/`): the grammars' own queries with Zed's capture
  names. YAML and TOML frontmatter, JSON params, HTML and a fenced block's language are injected as Zed's languages,
  if Zed has them; an expression is CEL.
- **The language server**, `compmd-lsp`: diagnostics, completion, hover, go to definition, document symbols, semantic
  tokens and code actions. The preview opens from the code action *Open preview*: Zed's extensions can't add a
  command.

## The language server

The extension starts `compmd-lsp --stdio`. It takes the one on your `PATH` (`npm i -g @compmd/lsp`, or
`cargo install compmd-lsp`); without one, it downloads the binary for your platform from CompMD's latest release on
GitHub, into the extension's own folder, and keeps it only when its SHA-256 is the release's (`SHA256SUMS`). A new
release replaces it the next time Zed starts the server.

## Install

Until it is listed in Zed's extensions: `zed: extensions`, *Install Dev Extension*, and choose this folder (Zed builds
it, with Rust's `wasm32-wasip2` target: `rustup target add wasm32-wasip2`).

## Development

```sh
cargo test --manifest-path editors/zed/Cargo.toml                                  # the release's names and sums
cargo build --release --target wasm32-wasip2 --manifest-path editors/zed/Cargo.toml   # what Zed builds
cargo clippy --target wasm32-wasip2 --manifest-path editors/zed/Cargo.toml -- -D warnings
```

The queries compile against the grammars with the tree-sitter CLI, from a checkout of compmd-grammars:
`tree-sitter query --grammar-path tree-sitter/compmd <this folder>/languages/compmd/highlights.scm <a .comp.md file>`.

The extension is developed here and published from its own repository, `comp-markdown/zed-compmd`, as Zed's
extension registry expects.

## License

Apache License 2.0.
