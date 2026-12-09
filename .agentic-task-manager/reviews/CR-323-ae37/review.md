+++
id = "01a24535-0cbe-705e-a79f-7977b6f7ae37"
number = 323
title = "A picture per component: compmd.previews"
status = "approved"
tasks = ["CMD-531"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T07:57:14Z
updated = 2026-12-05T08:02:48Z
+++

A picture per component, `compmd.previews`, as decided in CR-284 (option 2).

**The companion's wording, for your review** (`spec/compmd-registry-v1.md`): a new bullet in section 2, *Its components' pictures*; `previews` in section 6.4's table; section 6.5 serves its files; section 6.7 keeps only pictures within the rules, and only for components the entry lists. The changelog entry is under `### Unreleased`, and the schema gains `previews`. `cargo make spec-check` asks for a revision cut (`cargo make spec-revision`) before this is pushed.

**The publish check** (`@compmd/pack`, `showcase.ts`): each of `previews` is checked as `preview` is (published, PNG/WebP/JPEG, at most 200 KB), and so is its name against the document's `export.names` (any name when it is `*`).

**The builder** (`compmd-index`, `builder/entry.ts`, its own commit b5a7332 in the submodule): keeps each valid picture and serves it, and leaves out the rest with a note. A new `entry.test.ts`. The submodule needs pushing before this repository's commit that points to it.

**The take-previews script**: for each component a pack's `compmd.previews` names, a picture of its first `render=both` example in the demo, from the example's top (its code folded) through what it draws.

**The timeline pack** 0.3.1 names `timeline` and `event`, both from the demo's first example, so the two pictures are the same; published in `files`.

**The Components page** already showed a component's own picture (CMD-506), with its test; the client's `Entry` comment now says the key is the companion's.

Tests: the check's, the builder's (21 pass), the script's, the timeline pack's build and tests; lint clean in each.
