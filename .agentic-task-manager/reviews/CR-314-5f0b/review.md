+++
id = "01a2406d-0248-7262-8126-e69e2c705f0b"
number = 314
title = "The Zed extension, ready for Zed’s registry, and submitted"
status = "approved"
tasks = ["CMD-541"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-04T09:40:15Z
updated = 2026-12-04T10:15:58Z
+++

The Zed extension, ready for Zed's extension registry, and submitted.

- `extension.toml`: the grammars at their release v0.4.0 (84ab5ee), and the authors with a contact, `The CompMD authors <support@compmd.dev>`.
- `languages/cel/config.toml`: *CEL* is hidden, with no path suffixes, as *CompMD-Inline* is. It is only injected into CompMD, and doesn't claim `.cel` files: Zed's prerequisites take only the language an extension targets.
- `README.md`: the links are absolute, so they work in `comp-markdown/zed-compmd`, and the *Check*, *Try it* and *Development* sections say they run from `comp-markdown/compmd`.

`cargo make zed-check` passes. The maintainer tested the extension in Zed at zed-compmd fa6943b (the split of f35f9a0), and submitted it: [zed-industries/extensions#8563](https://github.com/zed-industries/extensions/pull/8563). Its `package` job's clang was killed on Zed's runner, as in another PR's run the same day; a re-run waits for a Zed maintainer.

The range also holds deaf786e, an archive of finished tasks.
