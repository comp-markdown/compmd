+++
id = "01a24539-098a-760f-a559-28204b454f8f"
number = 324
title = "Pack categories: any label of its form"
status = "approved"
tasks = ["CMD-532"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T08:01:35Z
updated = 2026-12-05T08:03:16Z
+++

A pack's category is a label of its own choosing, as decided in CR-286.

**The companion's wording, for your review** (`spec/compmd-registry-v1.md`, section 2): `compmd.category` is a short label of lowercase letters and digits, words joined by `-`, at most 32 characters (`data`, `maps`, `sheet-music`). The companion lists none: a tool chooses the labels it knows, their order and headings, and lists any other as written. A value not of that form is listed under `other`. Sections 6.3 and 6.4 give the category only when it has that form, and the schemas check the form rather than an enum. Changelog under `### Unreleased`; a revision cut is still due before a push.

**The form** is my proposal, since "lowercase words" wasn't settled further: the same as labels elsewhere, but with `-` only, so it reads well as a URL fragment (`#group-sheet-music`) and a heading (`Sheet music`). Worth a look.

**`@compmd/registry`**: `category.ts` is now the one place for categories. `isCategory` is the form; `KNOWN_CATEGORIES` is CR-286's order (`layout`, `logic`, `data`, …); `compareCategories` orders the known labels, then any other by name, then `other`; `categoryHeading` capitalizes a label and puts spaces between its words. `categoryOf` gives the label. These replace `PACK_CATEGORIES`, `PackCategory`, `isPackCategory`, `PACK_CATEGORY_LABELS`, and `pack-index.ts`'s own copy, `CARD_GROUPS`/`cardGroupLabel`. It's an API change, noted as 0.17.0 in the README. `groupListed` (the devtools' Packs tab) now groups by any label too.

**The publish check** takes any label of the form. **The builder** (submodule commit 3a041de) writes `category` only when it has the form; it uses the published registry 0.15.0, so it has its own copy of the form's regex for now.

**Pages:** the Components page and the devtools' Packs tab group by any label. Their tests now have a label the list doesn't know (`margin-notes`, `maps`) and one not of the form.

Tests: registry 112, the pack check, the builder (22), the devtools' Packs tab and the Components page's browser tests; lint clean in each.
