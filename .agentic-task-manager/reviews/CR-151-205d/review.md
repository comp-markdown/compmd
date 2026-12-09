+++
id = "01a2147c-b4cd-71f0-b20c-17553f40205d"
number = 151
title = "The language server’s semantic tokens, from the processor’s tokens()"
status = "approved"
tasks = ["CMD-417"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T20:54:06Z
updated = 2026-11-25T22:37:15Z
+++

The language server's semantic tokens, task 5 of [the language server's design](docs/language-server.md#semantic-tokens).

## What to check

- **The processor's `tokens()`** (`compmd::tokens`, new public API): each line read again as the parser reads it (component lines by their form, text for inline components and interpolations outside code and math, the YAML and TOML frontmatter's `md` key, a definition's or signature's fence), so a broken or half-typed line has its tokens. Only the tokens of `syntax/tokens.json` with an LSP type are given; brackets, braces, `=`, math and wiki links are left to the grammars. A quoted string is split around its interpolations, so tokens never overlap.
- **`surrounding` and `indent` moved** from the hints to `crate::surrounding`, shared by both; `Surrounding` tells a TOML frontmatter apart (the hints still give none there).
- **The server** (`features/`): `semanticTokens/full` and `/range` by the shared types, the modifier `unknown` for a name that stands for no component (Q6); a request goes to its document's worker (`Job::Request`), so later requests add a `DocumentRequest`. A request for a document that isn't open answers `null`; one the server doesn't know now gets `MethodNotFound` (before, no answer at all), bad params `InvalidParams`.
- **Tests**: `compmd-grammars`' shared test set (every case's span with a semantic type is covered by a server token of that type), the mapping checked against `tokens.json`, encoding units and ranges, and the request through the server.
