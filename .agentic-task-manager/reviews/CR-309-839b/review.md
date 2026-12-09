+++
id = "01a23afe-402a-733b-9bdc-21f68db6839b"
number = 309
title = "Templates: no empty choice option, braces escaped, so VS Code inserts snippets"
status = "approved"
tasks = ["CMD-542"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-03T08:21:10Z
updated = 2026-12-03T09:03:52Z
+++

You reported `$` and braces showing up in VS Code's completions. The cause is in the templates' snippets: VS Code's parser (`snippetParser.ts`) rejects a choice that has an empty option, and then inserts the whole `${N|…|}` as plain text.

- **Optional params:**
  - The container template used to offer them as `${N|,key=,…|}`, with an empty first option meaning *none*. That is what you saw.
  - They are no longer in the snippet. The param completion inside the braces offers them.
  - The design line in `docs/language-server.md` now says so.
- **Object param's default:** `${N:{}}` ended the placeholder at its first `}`. It is now `${N:{\}}`.
- **Enum members in a choice:** `\`, `,` and `|` are now escaped.
- **Tests** (`templates/tests.rs`):
  - the container's snippet;
  - an object's escaped brace;
  - an option's escapes;
  - no template has an empty choice option.
- **Checked:** `cargo test -p compmd-lsp` (453 tests) and clippy.

Arrays and objects still insert their parentheses (`data=(${2:{\}})`): that is how a CEL expression is written as a value.

To try it in VS Code, rebuild the server the extension runs (`cargo make vscode-check`, or your usual build).
