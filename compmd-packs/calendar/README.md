# @comp-markdown/calendar

A [CompMD](https://compmd.dev/) pack with one component, `calendar`: a month, or several side by side, with the days of events marked and the events listed under them by date, from data rows, in the document's language. It runs in the host's strict sandbox, its own code over the browser's `Intl`, with nothing bundled in. It is item 11 of [the first components](https://github.com/comp-markdown/compmd/blob/main/docs/first-components.md).

## Use it in a document

```md
---
md:
  import:
    - from: "@comp-markdown/calendar@1"
      names: [calendar]
  data:
    - from: ./season.csv
      as: season
---

::: calendar {rows=(md.data.season) date=day title=topic end=last month=2026-03 months=2}
- 14 March: Opening night
- 28 to 29 March: Spring walk on the coast path
- 11 April: Harbour clean-up
::: /calendar
```

- **`rows`** are the events, a row each. **`date`** and **`title`** name the fields of an event's day, an ISO date (`2026-03-14`), and its title; each is its own name by default (`date`, `title`). **`end`** names the field of an event's last day, for one over several days.
- **`month`** is the first month shown (`2026-03`), the first event's month by default; **`months`** how many, side by side, wrapping on a narrow page.
- **The body** is what a reader without the component sees: write the events as a list. The component draws from `rows` and doesn't show it.
- **Day and month names**, and the day a week starts on, are the document's language's (`md.lang`), or a use's own `lang`.
- **A row without a date**, or ending before it starts, fails the use with which row, and the body shows: a calendar that left an event out would say something false.
- **Its look is the host's:** event days in the theme's accent (`--compmd-accent`, `--compmd-surface-accent`, `--compmd-text-accent`), rounded by `--compmd-radius-full`, weekday names in `--compmd-text-muted` over `--compmd-border-subtle`, in the host's font (spec §9.4, §9.5). A host's theme, a hand-drawn one too, is the calendar's; with none, the spec's defaults.
- **On paper** each month prints whole.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/calendar dev     # the test page: demo.comp.md, its events in data/
pnpm --dir compmd-packs/calendar test    # the publish check, the component's tests, and the page in Chrome and WebKit
pnpm --dir compmd-packs/calendar lint    # eslint and the type check
```

## Licence

Apache 2.0.

## Releases

The pack has its own version, in `compmd-packs/versions.json`, released with `cargo make release-packs` (`RELEASING.md`).

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/calendar@1`.
- **0.1.0:** the first version.
