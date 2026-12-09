+++
id = "01a21a9f-90fa-75b6-96dd-0c1293562cad"
number = 177
title = "compmd-ts-mode ready for its own repository and MELPA"
status = "approved"
tasks = ["CMD-434"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-27T01:29:54Z
updated = 2026-11-27T06:50:40Z
+++

`editors/emacs/` ready to be split out as `comp-markdown/compmd-ts-mode` and listed on MELPA; publishing is CMD-451, after the release.

## What to look at

- **Renames, from package-lint** (its prefix rule accepts `compmd-ts`, not `compmd-`; 14 errors): `compmd-preview` → `compmd-ts-preview`, `compmd-lsp-install` → `compmd-ts-lsp-install`, `compmd-lsp-version` → `compmd-ts-lsp-version`, `compmd-lsp-install-directory` → `compmd-ts-lsp-install-directory`, the customize group `compmd` → `compmd-ts`, internals `compmd-ts--…`. Nothing released used the old names; nothing else in the repository names them. `compmd-ts-mode-…` instead is a mechanical change if you prefer it.
- **A fix for Emacs 30:** the grammar recipes used `:source-dir`, a keyword only Emacs 31 reads (30 took it for the git revision and failed to clone); they now use the positional form both read.
- **Headers:** `SPDX-License-Identifier: MIT` (it said Apache 2.0, while the code's license is MIT), `Keywords: languages, text`, an autoload cookie on `compmd-ts-lsp-install`; checkdoc's one finding (a prompt's capital).
- **`test/lint.el`:** package-lint (installed into a folder of its own), checkdoc and byte-compiling with warnings as errors. Two package-lint warnings are kept, `with-eval-after-load` at the lines that add the mode to Eglot's and project.el's lists only once they load, with the reason in the file.
- **`test/install-grammars.el`:** the three grammars from `compmd-grammars`, failing when one doesn't load (`treesit-install-language-grammar` only warns).
- **`.github/workflows/ci.yml`**, for the published repository: Emacs 30.1 and 31.1, the lint, the grammars, `compmd-lsp` from npm (after the release), `test/check.el`. Not run yet; checked by hand.
- **`melpa/compmd-ts-mode`**, the recipe for CMD-451; **`LICENSE`**, MIT, as MELPA wants one in the repository.
- **The README:** developed here, published as its own repository; installing from MELPA or by `package-vc-install` until it is listed.

## Checks

`test/lint.el` clean (the two warnings above); `cargo make emacs-check` 18 of 18; `check.el` against the grammars `install-grammars.el` installs, 18 of 18. On Emacs 31.1 only: Emacs 30 isn't installed here, so CI covers it once published. The `.el`'s copyright says "The CompMD authors", `LICENSE-CODE` your name: as it was, left.
