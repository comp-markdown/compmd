---
md:
  import:
    - from: "@comp-markdown/calendar@0"
      names: [calendar]
---

Each example of `calendar` shows its source, then what it draws. The events are in `data/season.csv`.

# A month of meetings

The first event's month, its days marked, and the events listed under it. The list in the body is what a reader without the component sees.

````compmd {render=both}
---
md:
  lang: en-US
  import:
    - from: "@comp-markdown/calendar@0"
      names: [calendar]
  data:
    - from: ./data/season.csv
      as: season
---

::: calendar {rows=(md.data.season) date=day title=topic}
- 14 March: Opening night
- 21 March: Tide pools at dawn
- 28 and 29 March: Spring walk on the coast path
::: /calendar
````

# Two months, an event over two days

`months=2` shows March and April side by side; `end` names the field of an event's last day.

````compmd {render=both}
---
md:
  lang: en-GB
  import:
    - from: "@comp-markdown/calendar@0"
      names: [calendar]
  data:
    - from: ./data/season.csv
      as: season
---

::: calendar {rows=(md.data.season) date=day title=topic end=last month=2026-03 months=2}
- 14 March: Opening night
- 28 to 29 March: Spring walk on the coast path
- 11 April: Harbour clean-up
- 25 April: Talk: the lighthouse keepers
::: /calendar
````

# In the document's language

Day and month names, and the day a week starts on, are the document's language's: here French, from Monday.

````compmd {render=both}
---
md:
  lang: fr
  import:
    - from: "@comp-markdown/calendar@0"
      names: [calendar]
  data:
    - from: ./data/season.csv
      as: season
---

::: calendar {rows=(md.data.season) date=day title=topic month=2026-04}
- 11 avril : Harbour clean-up
- 25 avril : Talk: the lighthouse keepers
::: /calendar
````
