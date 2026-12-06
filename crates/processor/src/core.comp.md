---
md:
  version: 1
  export:
    pack: "@compmd/core"
    version: "1.0.0"
    names: "*"
---

# @compmd/core

The built-ins (spec §9), built into every processor and imported into every document. A signature fence alone is
a component the processor implements. Each documents itself (spec §7.3): what an editor's hover shows.

```compmd component=box signature
category: layout
keywords: [border, padding, background, card, panel, design]
doc: |
  A box around blocks, laid out by `display`: one after another (`block`), in a row or a column (`flex`), or on a
  grid (`grid`). It is the layout the processor draws; `stack`, `row` and `grid` are boxes. A box is also how
  several blocks take the common params together: a padding, a border, a background.
params:
  display:
    type: block | flex | grid | contents
    default: block
    doc: |
      How the box lays out its blocks: `block`, one after another; `flex`, in a row or a column (`flex-direction`);
      `grid`, on a grid. `contents`, on a definition's fence only, gives the component no box.
  flex-direction:
    type: row | column
    default: row
    doc: With `display=flex`, `row` lays the blocks side by side and `column` top to bottom.
  gap:
    type: space
    default: none
    doc: The space between the blocks, `none`, `s`, `m`, `l` or a length.
  align-items:
    type: start | center | end | stretch
    default: stretch
    doc: Where the blocks sit across the layout, at its `start`, `center` or `end`, or `stretch`ed across it.
  justify-content:
    type: start | center | end | between | around | space-between | space-around
    default: start
    doc: |
      With `display=flex`, where the blocks sit along the layout; `between` and `around` share out the space left
      (`space-between`, `space-around`).
  flex-wrap:
    type: wrap | nowrap
    default: nowrap
    doc: With `display=flex`, whether blocks that don't fit go on a new line (`wrap`) or stay on one (`nowrap`).
  grid-template-columns:
    type: tracks?
    doc: 'With `display=grid`, the columns, as CSS writes them: `"12rem 1fr"`, `"repeat(3, 1fr)"`.'
  grid-template-rows:
    type: tracks?
    doc: With `display=grid`, the rows, as CSS writes them.
  grid-auto-rows:
    type: tracks?
    doc: 'With `display=grid`, the height of the rows no template gives: `1fr` makes each as tall as the tallest.'
  grid-template-areas:
    type: areas?
    doc: |
      With `display=grid`, named areas in quoted rows, which blocks are placed in with `grid-area`:
      `"'head head' 'side main'"`.
slots:
  default:
    doc: The blocks it lays out, each top-level block one item.
examples:
  - |
    ::: box {padding=m border=subtle border-radius=m}
    **Opening hours**

    Tuesday to Sunday, ten to six.
    ::: /box
```

```compmd component=stack {display=flex flex-direction=column gap=(gap) align-items=(align_items)}
category: layout
keywords: [vertical, list, spacing, flex, design]
doc: Blocks top to bottom, with a space between them.
params:
  gap:
    type: space
    default: none
    doc: The space between the blocks, `none`, `s`, `m`, `l` or a length.
  align-items:
    type: start | center | end | stretch
    default: stretch
    doc: Where the blocks sit across the stack, at its `start`, `center` or `end`, or `stretch`ed across it.
slots:
  default:
    doc: The blocks, each top-level block one item.
examples:
  - |
    ::: stack {gap=s}
    **The harbour walk**

    Two hours, along the old quay and back by the lighthouse.
    ::: /stack
---
{{md.slot}}
```

```compmd component=row {display=flex flex-direction=row gap=(gap) align-items=(align_items) justify-content=(justify_content) flex-wrap=(flex_wrap)}
category: layout
keywords: [columns, side by side, horizontal, flex, design]
doc: Blocks side by side, wrapping onto a new line when there isn't room.
params:
  gap:
    type: space
    default: none
    doc: The space between the blocks, `none`, `s`, `m`, `l` or a length.
  align-items:
    type: start | center | end | stretch
    default: stretch
    doc: Where the blocks sit across the row, at its `start`, `center` or `end`, or `stretch`ed to its height.
  justify-content:
    type: start | center | end | between | around | space-between | space-around
    default: start
    doc: Where the blocks sit along the row; `between` and `around` share out the space left.
  flex-wrap:
    type: wrap | nowrap
    default: wrap
    doc: Whether blocks that don't fit go on a new line (`wrap`) or stay on one (`nowrap`).
slots:
  default:
    doc: The blocks, each top-level block one item.
examples:
  - |
    ::: row {gap=l}
    **Low tide:** 09:40

    **High tide:** 15:55
    ::: /row
---
{{md.slot}}
```

```compmd component=grid {display=grid gap=(gap) align-items=(align_items) grid-template-columns=(grid_template_columns != null ? grid_template_columns : min != null ? "repeat(auto-fill, minmax(" + min + ", 1fr))" : null) grid-template-rows=(grid_template_rows) grid-auto-rows=(grid_auto_rows) grid-template-areas=(grid_template_areas)}
category: layout
keywords: [columns, cards, responsive, gallery, design]
doc: |
  Blocks on a grid: as many to a row as fit, each column at least `min` wide, or on the columns and areas you give.
  Without either, one column.
params:
  min:
    type: length?
    doc: 'The narrowest a column may be: the grid makes as many columns as there is room for (`min=14rem`).'
  gap:
    type: space
    default: none
    doc: The space between the blocks, `none`, `s`, `m`, `l` or a length.
  align-items:
    type: start | center | end | stretch
    default: stretch
    doc: Where the blocks sit in their rows, at the `start`, `center` or `end`, or `stretch`ed to the row's height.
  grid-template-columns:
    type: tracks?
    doc: 'The columns, as CSS writes them, in place of `min`: `"3fr 2fr"`.'
  grid-template-rows:
    type: tracks?
    doc: The rows, as CSS writes them.
  grid-auto-rows:
    type: tracks?
    doc: 'The height of the rows no template gives: `1fr` makes every row as tall as the tallest.'
  grid-template-areas:
    type: string?
    doc: 'Named areas in quoted rows, which blocks are placed in with `grid-area`: `"''head head'' ''side main''"`.'
slots:
  default:
    doc: The blocks, each top-level block one item.
examples:
  - |
    ::: grid {min=10rem gap=m}
    ::: box {padding=s border=subtle}
    **Monday:** the market
    ::: /box

    ::: box {padding=s border=subtle}
    **Tuesday:** the museum
    ::: /box
    ::: /grid
---
{{md.slot}}
```

```compmd component=if signature
category: logic
keywords: [condition, show, hide, when]
doc: |
  Shows its blocks when `when` is true, and its `else` slot when it is false. When only a value differs, an
  expression in a param is simpler: `tone=(done ? "success" : "neutral")`.
params:
  when:
    type: boolean
    doc: 'The condition, an expression: `when=(md.doc.draft)`.'
slots:
  default:
    doc: What shows when `when` is true.
  else:
    doc: 'What shows when it is false, after `:: #else`.'
examples:
  - |
    ---
    draft: true
    ---

    ::: if {when=(md.doc.draft)}
    **Draft:** not for sharing yet.
    :: #else
    Published.
    ::: /if
```

```compmd component=each signature
category: logic
keywords: [loop, repeat, list, for, data]
doc: |
  Repeats its blocks once for each item of `in`, which they read by its `as` name, with `md.loop` (`index`,
  `number`, `count`, `first`, `last`). `join` makes one list or one paragraph of them.
params:
  in:
    type: array
    doc: 'The items, an expression: `in=(md.doc.stops)`.'
  as:
    type: name
    doc: 'The name each item has in the blocks, a CEL identifier (no `-`): `as=stop`.'
  join:
    type: none | list | inline
    default: none
    doc: |
      How the iterations combine: `none`, their blocks one after another; `list`, one list, each iteration list
      items; `inline`, one paragraph, each iteration one paragraph's text.
  sep:
    type: string
    default: " "
    doc: With `join=inline`, the text between two iterations.
  last:
    type: string?
    doc: 'With `join=inline`, the text before the last iteration, `sep` unless given: `last=" and "`.'
slots:
  default:
    each: in
    as: as
    doc: The blocks repeated for each item, which read it by its `as` name, and `md.loop`.
  before:
    doc: 'Shown once above them, when there is at least one item: a heading.'
  empty:
    doc: Shown in their place when there are no items.
examples:
  - |
    ---
    stops: [the quay, the lighthouse, the old fort]
    ---

    ::: each {in=(md.doc.stops) as=stop join=list}
    - {{stop}}

    :: #before
    **On the walk:**
    ::: /each
```

```compmd component=value signature
category: data
keywords: [computed, expression, number, format, text]
doc: |
  Computed text in prose: what an expression gives, where `{{…}}` takes only paths. The text in `[…]` is what a
  plain renderer shows, so write the value it normally gives.
params:
  of:
    type: string
    doc: The text, an expression; a number or a date goes through `string()` or a formatting function.
examples:
  - |
    ---
    stops: [the quay, the lighthouse, the old fort]
    ---

    The walk has :value[3]{of=(string(size(md.doc.stops)))} stops.
```

```compmd component=date-input signature
category: logic
keywords: [input, form, calendar, day, reader]
doc: |
  A date the reader picks, for the input it is bound to: a field on an interactive page, the value as text
  elsewhere. The text in `[…]` is its label in a plain renderer; write the default into it.
params:
  bind:
    type: input<date>
    doc: The input it sets, by name, declared under `md.inputs` with the type `date`.
examples:
  - |
    ---
    md:
      inputs:
        from: date = (md.today())
    ---

    :: date-input[From: today] {bind=from}
```

```compmd component=number-input signature
category: logic
keywords: [input, form, field, number, reader]
doc: |
  A number the reader sets, for the input it is bound to: a field on an interactive page, the value as text
  elsewhere. The text in `[…]` is its label in a plain renderer; write the default into it.
params:
  bind:
    type: input<number>
    doc: The input it sets, by name, declared under `md.inputs` with the type `number`.
examples:
  - |
    ---
    md:
      inputs:
        guests: number = 2
    ---

    :: number-input[Guests: 2] {bind=guests}

    A table for {{md.input.guests}}.
```

```compmd component=text-input signature
category: logic
keywords: [input, form, field, type, reader]
doc: |
  Text the reader writes, for the input it is bound to: a field on an interactive page, the value as text
  elsewhere. The text in `[…]` is its label in a plain renderer; write the default into it.
params:
  bind:
    type: input<string>
    doc: The input it sets, by name, declared under `md.inputs` with the type `string`.
examples:
  - |
    ---
    md:
      inputs:
        name: string = friend
    ---

    :: text-input[Your name: friend] {bind=name}

    Hello, {{md.input.name}}.
```

```compmd component=select-input signature
category: logic
keywords: [input, form, choice, dropdown, reader]
doc: |
  One of an enum's members, which the reader picks, for the input it is bound to: a list of choices on an
  interactive page, the value as text elsewhere. The text in `[…]` is its label in a plain renderer; write the
  default into it.
params:
  bind:
    type: input<enum>
    doc: The input it sets, by name, declared under `md.inputs` with an enum type, whose members are the choices.
examples:
  - |
    ---
    md:
      inputs:
        walk: quay | lighthouse | fort = quay
    ---

    :: select-input[Walk: quay] {bind=walk}
```

```compmd component=toggle-input signature
category: logic
keywords: [input, form, checkbox, switch, reader]
doc: |
  Yes or no, which the reader switches, for the input it is bound to: a switch on an interactive page, the value
  as text elsewhere. The text in `[…]` is its label in a plain renderer; write the default into it.
params:
  bind:
    type: input<boolean>
    doc: The input it sets, by name, declared under `md.inputs` with the type `boolean`.
examples:
  - |
    ---
    md:
      inputs:
        tides: boolean = false
    ---

    :: toggle-input[Show the tides: no] {bind=tides}

    ::: if {when=(md.input.tides)}
    Low tide at 09:40, high tide at 15:55.
    ::: /if
```

## Functions

Every expression calls these as `md.` (spec §7.9): the processor implements each, so each is a function signature.
Where a function has another form than its fence writes, or gives a value its fence can't write, its `doc` says so.

```compmd function=currency signature
params:
  n: number
  code: string
  locale: string?
returns: string
doc: An amount written in a currency, by `md.lang`, or by the locale given.
```

```compmd function=number signature
params:
  n: number
  digits: number
  locale: string?
returns: string
doc: A number written with the digits given, by `md.lang`, or by the locale given.
```

```compmd function=date signature
params:
  d: date
  style: string
  locale: string?
returns: string
doc: |
  A date written in a style, `short`, `medium`, `long` or `full`, by `md.lang`, or by the locale given. It also
  takes a `timestamp` and a style, without a locale.
```

```compmd function=plural signature
params:
  n: number
  forms: map<string>
  locale: string?
returns: string
doc: |
  The plural form for a number by CLDR's plural category, `other` when there is no form for it, by `md.lang` or
  by the locale given. It also takes two forms, `md.plural(n, one, other)`, with a locale or not.
```

```compmd function=parseNumber signature
params:
  text: string
  locale: string?
returns: json
doc: |
  The number the text writes, trimmed, an optional: `.value()` is a `number`, and there is none for text that
  writes no number. Locale-free without a locale; with one, as the locale writes it.
```

```compmd function=parseDate signature
params:
  text: string
  locale: string
returns: json
doc: |
  The `date` the text writes, trimmed, in the locale's short, numeric style or in ISO, an optional: `.value()` is
  a `date`, and there is none for anything else.
```

```compmd function=today signature
returns: date
doc: The render date, a `date`, in the render's time zone (`md.tz`).
```

```compmd function=now signature
returns: timestamp
doc: The render time, a `timestamp`.
```

```compmd function=dateOf signature
params:
  t: timestamp
returns: date
doc: The `date` of a `timestamp` in the render's time zone (`md.tz`).
```

```compmd function=addDays signature
params:
  d: date
  n: number
returns: date
doc: A `date` some days after another; before it for a negative number.
```

```compmd function=daysBetween signature
params:
  a: date
  b: date
returns: int
doc: The days from one `date` to another, an `int`, negative when it is before.
```

```compmd function=startOf signature
params:
  d: date
  unit: string
returns: date
doc: The first `date` of its `"week"` (by `md.lang`'s first day), `"month"` or `"year"`.
```

```compmd function=encodeUriComponent signature
params:
  text: string
returns: string
doc: The text percent-encoded as one component of a URL, as JavaScript's `encodeURIComponent`.
```

```compmd function=sum signature
params:
  list: list<number>
returns: number
doc: The sum of the numbers; `0` for an empty list.
```

```compmd function=groupBy signature
params:
  list: list<json>
  field: string
returns: map<list<json>>
doc: A map from each value of a field to its records, in order.
```

```compmd function=list signature
params:
  list: list<json>
  kind: string?
  locale: string?
returns: string
doc: |
  The elements written as a list, by `md.lang`'s list pattern, or the locale's given; with `"or"`, as
  alternatives, and with `"and"` as without it.
```
