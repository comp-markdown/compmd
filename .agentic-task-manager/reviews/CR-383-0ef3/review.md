+++
id = "01a2518f-ce21-7676-8674-8956e8cb0ef3"
number = 383
title = "A pack release is a task of its own; a pack task is done once approved"
status = "approved"
tasks = ["CMD-627"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T17:31:48Z
updated = 2026-12-07T17:32:42Z
+++

As agreed: a pack task is done once its review is approved, and the npm release is a task of its own, one for each batch of versions. Blocked is for a real decision only.

To check:
- **AGENTS.md**, *Tasks and reviews*: the rule that a pack task waits blocked on its release is replaced. A pack task is done on approval, and the first one with a new version creates the release task or joins the open one. A new line says blocked is for a decision only.
- **RELEASING.md**, the new *The release task* section, before *The packs*. It covers the task's name (the versions it releases), the label `release`, `with: user`, and its dependencies on the pack tasks. It says who creates it and who joins it, gives its five steps (placeholders, release-packs, approve-packs, index listing with `unreleased.json`, deprecate-placeholders), and when it is done. In *A new pack*, the placeholders are the release task's first step, since a trusted publisher expires in 2 days.

Today's five pack tasks (CMD-327, 328, 329, 589, 620) are approved and released, so under this rule they are done. They are in to do now, their approvals lost when they were blocked, and a person marks them done.
