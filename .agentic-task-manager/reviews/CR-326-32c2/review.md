+++
id = "01a24562-670c-73fd-8303-148018db32c2"
number = 326
title = "npm downloads in the pack index, and sorting by them"
status = "approved"
tasks = ["CMD-534"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T08:46:46Z
updated = 2026-12-05T09:36:20Z
+++

npm downloads in the pack index, and the Components page sorting by them.

**The builder** (`compmd-index` commit d875330): `builder/downloads.ts` counts each listed pack's npm downloads, last week and last month, from `api.npmjs.org` (two requests a pack; npm's bulk endpoint doesn't take scoped names). The index builds hourly, so counts are fetched only when the last count is a day old: `packs.json` gains `downloadsCounted` beside each pack's `downloads: {week, month}`. Both are the index's own keys, not the companion's. A pack npm gives no count for keeps its last one, with a line in the report; the built-ins have none. Counting is on only when the run names the API (`main.ts`), so tests never reach npm. Tests: the API served from the test, a failing pack keeping its count, and the day's rule.

**`@compmd/registry`**: `Listed.downloads` and `Downloads`; `cardsOf(entry, downloads)` puts the pack's weekly count on each card (`weeklyDownloads`); `sortCards(cards, filter, order)` gives one list, most downloaded first (cards with no count last, ties by name) or by name; `groupCards` still orders by category.

**The Components page**: a *Sort* select beside the filter (by category, most downloaded, by name); the last two are one list with no headings. Each card shows "N downloads a week" after its pack. Its browser test has a fixture `packs.json` with downloads.

**The registry's `Listed`** breaks the new naming rule; CMD-587 renames it with the rest.
