# @compmd/lsp

The [CompMD](https://compmd.dev/) language server, `compmd-lsp`, for editors that find it on npm: diagnostics, completion, hover, signature help, go to definition and semantic tokens for CompMD documents, with their project's configuration and packs.

```sh
npm i -g @compmd/lsp
compmd-lsp --stdio
```

npm installs the binary for your platform beside it, from one of its optional dependencies: `@compmd/lsp-<os>-<cpu>` for macOS, Linux and Windows on arm64 and x64. Elsewhere, `cargo install compmd-lsp` builds it. The binaries are on each GitHub release too, with their SHA-256 sums.

## Stable surface

What this package keeps from one minor version to the next ([compatibility](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)): the command it installs, `compmd-lsp`, with its flags (`--stdio`), and the language server protocol it speaks: the features above, with the settings and the requests of its own that [the crate's README](https://github.com/comp-markdown/compmd/blob/main/crates/lsp/README.md) describes. It has no `exports`: its files, and the binary packages it installs from, are internal.

## Status

Released with CompMD's packages at the same version.

**Versions:**
- **1.1.0:** `compmd-lsp` 1.1.0: the spec's version 1.1; nothing else changed.
- **1.2.0:** `compmd-lsp` 1.2.0: the preview renders in host mode, so embeds open as on a site, and CompMD's player and post embeds open at once unless `"embeds": "confirm"`; a block whose pack imports a library pack draws in the preview; completion and diagnostics fixes.
- **1.2.1:** `compmd-lsp` 1.2.1: the Windows binaries carry their C runtime, so they start on a Windows without the Visual C++ runtime, where 1.2.0's didn't start; nothing else changed.
- **1.3.0:** `compmd-lsp` 1.3.0, on the processor's 1.3.0 (the spec's version 1.2): writable file params, and the preview writes a use's state files beside its document. Also, a GFM alert in a file with CRLF line endings is read as an alert, where 1.2.1 read its marker as text (and, in a Markdown file, reported it as a broken link).
- **1.4.0:** nothing changed; released with `@compmd/render` 1.4.0, whose box keeps its toolbar above a drawing's own layers, and `@compmd/registry` 1.4.0, whose listed packs' demos bring their files that aren't text.
- **1.5.0:** `compmd-lsp` 1.5.0: no question about adding npm for CompMD's own packs; the import's warning says what to do, and its quick fix does it. A table with values in its cells lines up in an editor that shows inlay hints (`inlayHints` in a `compmd/drawing` request).
- **1.6.0:** `compmd-lsp` 1.6.0: links between a project's Markdown and CompMD files work in the preview, one server for all of them; the preview can be opened over SSH (`preview.port`); and the drawing plan says which files are plain Markdown (`plainMarkdown`).
- **1.0.0:** `compmd-lsp` 1.0.0: the spec's version 1.0, and a preview on the sandbox's 1.0.0 ([the crate's versions](https://github.com/comp-markdown/compmd/blob/main/crates/lsp/README.md)). From 1.0.0, a 1.x release only adds to what *Stable surface* names ([what 1.0 promises](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)).
- **0.20.0:** `compmd-lsp` 0.20.0: the spec's draft `1.0-draft.33`, and a preview on the sandbox's 0.20.0 ([the crate's versions](https://github.com/comp-markdown/compmd/blob/main/crates/lsp/README.md)).
- **0.19.0:** `compmd-lsp` 0.19.0: the spec's draft `1.0-draft.31`, and a preview that shows embeds ([the crate's versions](https://github.com/comp-markdown/compmd/blob/main/crates/lsp/README.md)).
- **0.18.0:** `compmd-lsp` 0.18.0: completion of a `file` param's paths, W134, and the preview reading a saved file again; the spec's draft `1.0-draft.30` ([the crate's versions](https://github.com/comp-markdown/compmd/blob/main/crates/lsp/README.md)).
- **0.17.0:** `compmd-lsp` 0.17.0: completion, hover, signature help and go to definition for functions in expressions, a document's own and an import's; the box params `controls` and `zoom`; a component with a `parent` offered only inside it; the spec's draft `1.0-draft.28` ([the crate's versions](https://github.com/comp-markdown/compmd/blob/main/crates/lsp/README.md)).
- **0.16.1:** `compmd-lsp` 0.16.1: a heading that says nothing yet no longer breaks VS Code's outline ([the crate's versions](https://github.com/comp-markdown/compmd/blob/main/crates/lsp/README.md)).
- **0.16.0:** `compmd-lsp` 0.16.0: templates, refactorings and a formatter; hover and completion on an expression's operators and literals; a rendered block's grammar in `compmd/blocks`, for an editor that colours it; the spec's draft `1.0-draft.27` ([the crate's versions](https://github.com/comp-markdown/compmd/blob/main/crates/lsp/README.md)).
- **0.15.0:** `compmd-lsp` 0.15.0: under the Apache License 2.0 from this version (MIT before); a host's object types from the `objectTypes` setting or `editor.objectTypes`; `@compmd/basics` in every document unless the configuration turns it off, the spec's draft `1.0-draft.26` in expressions, and the preview's **Host style** and its dialog asking about a data origin ([the crate's versions](https://github.com/comp-markdown/compmd/blob/main/crates/lsp/README.md)).
- **0.14.0:** `compmd-lsp` 0.14.0: a component's documentation, from its signature, in hover, completion and signature help, the built-ins' included, and the preview drawing a definition's examples under it ([the crate's versions](https://github.com/comp-markdown/compmd/blob/main/crates/lsp/README.md)).
- **0.13.0:** `compmd-lsp` 0.13.0: the drawing as render-markdown.nvim draws, a table's cells padded to their columns' widths whether its text is aligned or not, and `concealsMarkdown` for a client that hides Markdown's inline markup ([the crate's versions](https://github.com/comp-markdown/compmd/blob/main/crates/lsp/README.md)).
- **0.12.0:** the first version.

## License

Apache 2.0
