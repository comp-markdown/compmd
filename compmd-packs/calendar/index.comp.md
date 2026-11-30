---
md:
  import:
    - from: ./dist/calendar.js
      names: [calendar]
  export:
    pack: "@comp-markdown/calendar"
    version: "0.1.0"
    names: [calendar]
---

# @comp-markdown/calendar

`calendar` shows a month, or several side by side, with the days of events marked, and the events listed under them by date: a club's meetings, a festival's programme, a newsletter's dates for the season. It is a container: its body is the author's list of the events, which a reader without the component sees; the component draws from `rows`.

```md
::: calendar {rows=(md.data.meetings) date=day title=topic month=2026-03 months=2}
- 14 March: Opening night
- 2 April: Spring walk
::: /calendar
```

`date` and `title` name the fields of an event's day (an ISO date, `2026-03-14`) and its title; `end` names the field of its last day, for an event over several days. `month` is the first month shown, the first event's by default; `months` how many. Day and month names, and the day a week starts on, are the document's language's (`md.lang`), or a use's own `lang`. It prints as it shows.

```compmd component=calendar signature
doc: |
  A month, or several, with the days of events marked and the events listed by date, from data rows. A container: its
  body is the author's list of the events, for a reader without the component; the component draws from `rows`.
params:
  rows:
    type: array
    doc: The events, each a record, such as a CSV file's rows from `md.data`.
  date:
    type: string
    default: date
    doc: The field of an event's day, an ISO date (2026-03-14).
  title:
    type: string
    default: title
    doc: The field of an event's title.
  end:
    type: string?
    doc: The field of an event's last day, inclusive, for an event over several days.
  month:
    type: string?
    doc: The first month shown, as 2026-03; the first event's month by default.
  months:
    type: number
    default: 1
    doc: How many months, side by side.
slots: [default]
examples:
  - |
    ::: calendar {rows=[{"date": "2026-03-14", "title": "Opening night"}, {"date": "2026-03-28", "title": "Spring walk"}]}
    - 14 March: Opening night
    - 28 March: Spring walk
    ::: /calendar
```
