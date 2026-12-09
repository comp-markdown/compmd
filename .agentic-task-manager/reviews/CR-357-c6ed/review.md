+++
id = "01a24d93-a518-70a2-b2e7-0690b7a5c6ed"
number = 357
title = "Function fences in the editors and the sandbox, on the grammars' v0.5.0"
status = "approved"
tasks = ["CMD-603"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T22:57:31Z
updated = 2026-12-06T22:59:24Z
+++

The editors and the sandbox on the grammars' release v0.5.0, which reads a function fence (spec §7.9). The range also holds f4539e1 (CMD-604): the Tauri example's `Cargo.lock` at 0.17.0.

- **Pins:** the submodule, Zed's `extension.toml`, Helix's `languages.toml` and Neovim's `upstream/parsers.lua` at 3088eab (v0.5.0); the READMEs say v0.5.0. Emacs follows the default branch, so it has no pin.
- **Queries:**
  - Zed and Helix colour `slug` of `function=slug` as `@function` and inject a function's body as `cel`.
  - Emacs does the same, with `font-lock-function-name-face` and a range rule.
  - Neovim takes the grammars' own queries, which have it already.
- **A Helix fix past the task:** Helix applied neither a function's body nor a component definition's body as an injection until the rule had `injection.include-children`. Both rules have it now, and the check covers both.
- **Checks:**
  - Each editor check's sample has a function fence. Zed checks the name's capture, Helix and Emacs the name and the body's number, and VS Code the server's `function` token.
  - All five pass: zed, helix, emacs, neovim and vscode.
- **Sandbox:**
  - `@compmd/textmate` is now 0.5.0, and `minimumReleaseAgeExclude` names only that version.
  - A test checks a function fence in a Markdown block: its name and its number in GitHub's colours.
  - The 0.17.0 entry in the sandbox README says so.
