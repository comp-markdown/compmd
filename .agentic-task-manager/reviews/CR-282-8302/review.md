+++
id = "01a237af-b896-7509-a974-3737ca928302"
number = 282
title = "The index publishing workflow"
status = "approved"
tasks = ["CMD-507"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T16:56:32Z
updated = 2026-12-02T18:28:00Z
+++

I8 of the pack index: the publishing workflow, `comp-markdown/index`'s `.github/workflows/pages.yml` (commit `e9be297` there, pushed; this commit moves the submodule to it).

- **When:** hourly (`17 * * * *`), on a push to `main` that changes the listing, the builder, the pages or the workflow, and by hand. One run at a time, none cancelled, so each reads what the last wrote.
- **What it reads and keeps:** decision 16's "the index as published" is the branch `published`, made on the first run. Each run checks it out beside `main`, copies the pages of `site/` over it (the root page, each version's root page, and the empty lists a new version starts with, which the builder then writes again), runs the builder on `published/v1` with its report as the run's summary, commits what changed to `published` as `github-actions[bot]`, and publishes it to Pages.
- A builder that stops fails the run (bash with pipefail around `tee`), so a half-written index isn't published.

The first run passed (build 47s, deploy 16s); `https://index.compmd.dev/v1/names.json` lists all 17 components of the 16 packs. The README says how it runs.
