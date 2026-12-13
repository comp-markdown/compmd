---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
---

Each example of `chart` shows its source, then what it draws. The data is in `data/`.

# Grouped bars

`x` along the bottom, `y` up the side; `series` gives each region a colour, and `stack=grouped` puts them side by
side.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/sales.csv
      as: sales
      schema: {month: string, region: string, amount: number}
---

:: chart[Sales by region, side by side] {type=bar rows=(md.data.sales) x=month y=amount series=region stack=grouped}
````

# Bars

One series: a bar for each row, in the palette's first colour, with a shine and a soft shadow.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/sales.csv
      as: sales
      schema: {month: string, region: string, amount: number}
---

:: chart[Sales by month] {type=bar rows=(md.data.sales) x=month y=amount}
````

# Stacked by a field

`series` splits the rows into series, stacked, with a legend.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/sales.csv
      as: sales
      schema: {month: string, region: string, amount: number}
---

:: chart[Sales by month and region] {type=bar rows=(md.data.sales) x=month y=amount series=region}
````

# Normalized

`stack=normalized` shows each series' share of its bar.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/sales.csv
      as: sales
      schema: {month: string, region: string, amount: number}
---

:: chart[Each region's share of the month] {type=bar rows=(md.data.sales) x=month y=amount series=region stack=normalized ylabel=Share}
````

# Across

`horizontal` draws the bars across, in a shorter box.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/sales.csv
      as: sales
      schema: {month: string, region: string, amount: number}
---

:: chart[Sales by month, across] {type=bar rows=(md.data.sales) x=month y=amount series=region horizontal height=14rem}
````

# A line

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/sales.csv
      as: sales
      schema: {month: string, region: string, amount: number}
---

:: chart[Sales over the months] {type=line rows=(md.data.sales) x=month y=amount series=region xlabel=Month ylabel=Sales}
````

# An area

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/sales.csv
      as: sales
      schema: {month: string, region: string, amount: number}
---

:: chart[Sales over the months, stacked] {type=area rows=(md.data.sales) x=month y=amount series=region}
````

# A scatter chart, and bubbles

`size` makes each dot as large as its field.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/cities.csv
      as: cities
      schema: {city: string, area: number, population: number, parks: number}
---

:: chart[Population by area] {type=scatter rows=(md.data.cities) x=area y=population}

:: chart[Population by area, sized by parks] {type=scatter rows=(md.data.cities) x=area y=population size=parks}
````

# A histogram

How often each value comes, in bins along `x`.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/commutes.csv
      as: commutes
      schema: {mode: string, minutes: number}
---

:: chart[How long commutes take] {type=histogram rows=(md.data.commutes) x=minutes}
````

# A heatmap

`value` colours each cell.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/visits.csv
      as: visits
      schema: {day: string, time: string, visits: number}
---

:: chart[Visits by day and time] {type=heatmap rows=(md.data.visits) x=day y=time value=visits}
````

# A few from none

`scale=log` on a heatmap where most cells are small: a few stand out from none, and the cells of 0 are left empty.
The names along the bottom are kept whole, turned when the chart is too narrow for them.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
---

:: chart[Bugs fixed by team and week] {type=heatmap x=team y=week value=bugs scale=log height=16rem rows=[{"team": "documentation-and-guides", "week": "W1", "bugs": 0}, {"team": "documentation-and-guides", "week": "W2", "bugs": 2}, {"team": "processor-and-parser", "week": "W1", "bugs": 41}, {"team": "processor-and-parser", "week": "W2", "bugs": 1}, {"team": "renderer-and-sandbox", "week": "W1", "bugs": 0}, {"team": "renderer-and-sandbox", "week": "W2", "bugs": 7}, {"team": "editors-and-language-server", "week": "W1", "bugs": 3}, {"team": "editors-and-language-server", "week": "W2", "bugs": 0}]}
````

# Boxes

The spread of `y` for each `x`.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/commutes.csv
      as: commutes
      schema: {mode: string, minutes: number}
---

:: chart[Commute times by mode] {type=box rows=(md.data.commutes) x=mode y=minutes}
````

# A pie, and a donut

`series` names the slices, `value` sizes them; each slice is the sum of its rows.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/sales.csv
      as: sales
      schema: {month: string, region: string, amount: number}
---

:: chart[Sales by region] {type=pie rows=(md.data.sales) series=region value=amount}

:: chart[Each month's share of sales] {type=donut rows=(md.data.sales) series=month value=amount}
````

# Written out

Rows can be written in the use, as JSON.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
---

:: chart[Books read by month] {type=bar x=month y=books height=12rem rows=[{"month": "Jan", "books": 3}, {"month": "Feb", "books": 5}, {"month": "Mar", "books": 2}]}
````

# Your own colours

`palette` names one of Observable Plot's schemes for the series, or gives one colour to a chart without them.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/sales.csv
      as: sales
      schema: {month: string, region: string, amount: number}
    - from: ./data/commutes.csv
      as: commutes
      schema: {mode: string, minutes: number}
---

:: chart[Sales by month and region, in set2] {type=bar rows=(md.data.sales) x=month y=amount series=region palette=set2 height=14rem}

:: chart[How long commutes take, in teal] {type=histogram rows=(md.data.commutes) x=minutes palette="#2a9d8f" height=14rem}
````

# Plain

`plain` is Observable Plot's own look: flat, bars as wide as Plot draws them, and one series in the text's colour.

````compmd {render=both}
---
md:
  import:
    - from: "@comp-markdown/chart@1"
      names: [chart]
  data:
    - from: ./data/sales.csv
      as: sales
      schema: {month: string, region: string, amount: number}
---

:: chart[Sales by month, plain] {type=bar rows=(md.data.sales) x=month y=amount plain height=14rem}
````
