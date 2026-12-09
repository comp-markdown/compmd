+++
id = "01a2497b-2a0a-7499-a87f-40eec5934649"
number = 338
title = "The website rebuilds daily, for scheduled posts"
status = "approved"
tasks = ["CMD-568"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T03:52:18Z
updated = 2026-12-06T04:21:38Z
+++

The website rebuilds once a day, so the blog's scheduled posts appear on their date (`cblo` leaves a post dated ahead out of the build, CMD-539). Your go for the workflow change: 2026-12-06.

## What to check

- `.github/workflows/pages.yml`: `schedule: - cron: "17 0 * * *"`, 00:17 UTC, beside `push`, `pull_request` and `workflow_dispatch`. The blog sets no `timezone`, so its days are UTC's, which a run just after midnight UTC matches. The odd minute keeps it off the hour's start, GitHub's busiest. The `deploy` job runs for any event but a pull request, so a scheduled run deploys; the concurrency group (`pages`) makes it wait for a push's deploy, never cut one off.
- A scheduled run builds `main` as it is, so it also deploys whatever is on `main` (already pushed): nothing that a push wouldn't have deployed.
- GitHub stops a public repository's scheduled workflows after 60 days without a commit; `docs/ci.md` (decision 11) and `website/docs/design.md` (decision 2) say so.
- Not checked here: GitHub runs it only once it is on `main` (after the push), and the first scheduled run is the check.
