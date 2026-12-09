+++
id = "01a214e2-d2a9-778c-ac3c-c23d1d90139e"
number = 152
title = "Completion, hover, signature help and go to definition, with auto-import from the project’s packs"
status = "approved"
tasks = ["CMD-418"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T22:45:39Z
updated = 2026-11-25T22:46:07Z
+++

Completion, hover, signature help and go to definition: task 6 of [the language server's design](docs/language-server.md#completion-hover-signature-help-go-to-definition).

## What to check

- **The processor** (public API): `Processor::signature_at` (`hints::SignatureHelp`: the call an expression's place is in, with the function and argument, found by reading the line inside an `=(…)` param; or a component's param list, with every param it takes and the one written) and `Processor::definition_at` (`hints::Defined`: a component's definition, an import's `from`, a data import). Each resolved document records what each import's `from` loaded (`Document::imported`), so definitions follow imports. A ` ```compmd ` example's param list has hints (`render`, `source` by default; the common params; `class`, `id`). `DeclaredType::written` is public. `hints::at` shares its place and its lookup (`Place::at`, `found`) with the two new queries.
- **The server** (`features/`): completion from the hint's completions (kinds by subject, a function's or a param's documentation from the catalog), hover as Markdown with the diagnostics at the place, signature help, and definition (a file named by diagnostics found through `Places`: the root, or a found pack's folder). `DocumentRequest::read` reads each request, so a feature adds itself there; `Asked` is what the worker answers from; `Encoding::range` replaces the conversions the diagnostics and the tokens had.
- **Auto-import from the project's packs** (IN-1): the components each folder or installed pack exports, found by processing a document that imports it with `names: "*"` (`pack_components`, when a completion first needs them, again after a reload), offered on a component's name with the edit that imports them (`import_edit`): an item of `md.import` in YAML where its list is, `md.import` or `md` added, a `[[md.import]]` table in TOML, or a YAML frontmatter; nothing for `md` or `md.import` written on one line. The import names the pack's major version (`@site/components@2`), its minor one below 1.0.0. Registries' known packs come with CMD-420.
- `Project` (the configuration and packs) is a module of its own, shared by the worker and the probes.
