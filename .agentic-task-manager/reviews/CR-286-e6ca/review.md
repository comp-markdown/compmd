+++
id = "01a2380a-155d-77d8-989c-5c2501d5e6ca"
number = 286
title = "Components page: a card per component, Common first"
status = "approved"
tasks = ["CMD-529"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-02T18:35:14Z
updated = 2026-12-02T19:14:12Z
+++

As decided in CR-284 (1A and 4): the Components page is a card per component, the built-ins first under Common.

- **`@compmd/registry`**: `cardsOf(entry)`, a card per component (its name, the first line of its `doc`, its pack and version, its group, its picture: its own from the entry's `previews`, else its pack's `preview`); `groupCards(cards, filter)`, the cards a filter keeps by group, Common first then the companion's categories, each by name; `CARD_GROUPS`, `CARD_GROUP_LABELS`. The README says so. 4 unit tests.
- **`PackList.svelte`**: reads `packs.json`, then each pack's newest entry at once, and shows the cards; a card links to its place on its pack's page (`?pack=…#component-<name>`, the anchor the page has). A pack whose entry can't be read is named, its components left out. "No component matches" for a filter that keeps nothing; the empty index's wording stays.
- **Tests**: the fixture index gains a pack of two components and a built-in with a picture of one of its components; 9 page tests (2 new: the picture fallbacks, an entry that can't be read). `cargo make site` passes; lint clean.

Packs 3's CMD-530 replaces the entry reads with `packs.json`'s summaries.
