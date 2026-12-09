+++
id = "01a21bfb-e516-70bc-85d8-3cbe34b763f5"
number = 185
title = "Helix: compmd-lsp for Markdown files"
status = "approved"
tasks = ["CMD-446"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T07:50:22Z
updated = 2026-11-27T08:06:09Z
+++

T9 of the design (decision 13): Helix's `markdown` gets `compmd-lsp`, after Helix's own Marksman and markdown-oxide (its defaults, as `hx --health markdown` lists them), and the README says what Markdown files get without drawing and how to turn it off.

## What to look at

- **`languages.toml`:** a `[[language]] name = "markdown"` entry with `language-servers = ["marksman", "markdown-oxide", "compmd-lsp"]`. Helix merges an entry by its name, and a list replaces the default, so the entry lists Helix's two first.
- **The README's *Markdown files*:** tables by `:format` (Helix has no on-type formatting) and the table code actions, the preview, a `.md` file with `md` served as CompMD, and *Read as CompMD*. To turn it off, leave `compmd-lsp` out of `markdown`'s servers, or set `config = { markdown = { enabled = false } }`. Helix sends `config` as `initializationOptions`, which the server reads as its settings, and its `workspace/configuration` answer for `compmd` is null, so they stay.
- **Links and headings** aren't in the README yet: CMD-443 and the tasks after it add them, and the README then says which of Marksman's features they repeat.

## Checks

`cargo make helix-check`: 20 checks, all hold, the new one being that `markdown` has `compmd-lsp`. `cargo make ci` green (lines 99.06%).
