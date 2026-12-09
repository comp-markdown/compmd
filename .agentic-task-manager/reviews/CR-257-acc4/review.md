+++
id = "01a23064-c116-77e7-9b61-eb03518aacc4"
number = 257
title = "The repository comp-markdown/index"
status = "approved"
tasks = ["CMD-504"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T06:57:19Z
updated = 2026-12-01T07:00:34Z
+++

The repository `comp-markdown/index` (CMD-504, I5 of the pack index), created as you decided: with gh, public, MIT, pushed to freely, and a submodule here.

**On GitHub:**
- [comp-markdown/index](https://github.com/comp-markdown/index) is created, with a first commit (`4e7bab6`):
  - **README:** what the index is, how to list a pack (publish, optionally give a category, demo and picture, open a pull request adding its name), what the workflow and the maintainer check, how a pack leaves, how it's built;
  - **`listing.json`:** the 16 packs of `compmd-packs/`, each with the date it was listed and by whom, and an empty `withdrawn`;
  - **`site/index.html`:** the root page, saying what the index is and linking to its files, the Components page, the spec and the repository;
  - the MIT licence and a `.gitignore`.
- Pages is on, built by a workflow (CMD-507 adds the workflow), with its domain set to `index.compmd.dev`.

**Here (`89910a0`):**
- the submodule at `compmd-index/`;
- the README's folder list and AGENTS.md (push it before a commit that points to it).

atm can't name a submodule in a commit, so this one is a plain `git commit` of exactly those paths.

**Left for you, split into CMD-512:** the DNS record, `index.compmd.dev` CNAME to `comp-markdown.github.io` in Route 53. The blog post (CMD-15) now waits on it too.

Our packs aren't on npm yet (CMD-503). Until then, the builder will report each of them as not found.
