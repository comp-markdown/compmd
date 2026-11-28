# Reading and showing typed values in CEL

**Status: proposed (2026-11-27), for review with the maintainer (CMD-467, from IN-6).** What CompMD's CEL profile (spec §8.2) adds so a host can describe a value type with a few expressions: `read` (typed text to a value), `show` (a value to its text) and `check` (a condition a value meets), each run for every value a document or a table shows, so deterministic, locale-free and cheap. Nothing here is in the spec until the decisions are settled; each then becomes a spec change of its own, with its conformance cases.

## Decisions (proposed)

1. **Optional values, as CEL has them.** The profile takes CEL's optional types: `optional.of(v)`, `optional.none()`, `x.?field`, `list[?i]` and `map[?key]`, and on an optional `hasValue()`, `value()`, `orValue(v)`, `or(other)`, and the macros `optMap(x, e)` and `optFlatMap(x, e)`. A reading that fails is then "no value", which the host shows as such, never an evaluation error (F024). The checker types them `optional(T)`.

2. **Patterns: RE2, as a literal.** The profile takes CEL's `matches(text, pattern)` and adds `md.captures(text, pattern)`: an `optional(list(string))` of the pattern's groups when the whole of `text` matches it (`""` for a group that took no part), `optional.none()` when it doesn't. The dialect is RE2's, which every implementation can run in time linear in the text: no backreferences and no lookaround. The pattern MUST be a string literal, so it is checked, and compiled once, when the expression is (F024 for a pattern that isn't RE2). This lifts the reason §8.2 gives for leaving `matches` out: the dialect is named, and no pattern can be made slow.
   - *Not CEL's `regex.extract`:* it gives one group, and IN-6's examples need two or three.

3. **Text to a number, locale-free: `md.parseNumber(text)`.** An `optional(double)`: `text`, trimmed, when it is a decimal number (`-?digits(.digits)?`, an exponent allowed), and `optional.none()` otherwise; grouping (`1,000`), locale separators (`7,5`), `NaN` and `Infinity` are not numbers. `double(text)` stays as CEL has it.

4. **Formatting, locale-free: the strings extension's `format`.** `"%.1f %s".format([7.5, "mi"])` is `"7.5 mi"`. The verbs are `%s` (a value as interpolation writes it, §8.1), `%d` (an `int`), `%f` and `%.Nf` (a `double` with `N` decimals, 6 without), and `%%`. Each verb but `%%` takes a width, the least number of characters it writes, padded with spaces before it, or with zeros after a `0` for `%d` and `%f`: `"%d:%02d".format([1, 5])` is `"1:05"`, `"%5.1f".format([7.5])` is `"  7.5"` (settled in the review). Locale-aware display stays the job of `md.number`, `md.currency` and `md.date`, or the host's around the result.

5. **Durations need nothing new.** `duration("1h30m")`, their arithmetic with timestamps and their getters are in the profile already.

6. **A bounded evaluation, in the spec.** Every evaluation already stops after 100 000 steps (one a node, one a character or element built, one a pair compared): an expression that would take more is F024. The spec gains it: a processor MUST bound each evaluation, and stops one that runs past the bound with F024; 100 000 steps, counted as above, is the bound conformance assumes.

7. **A pure expression: no render context.** The spec names it: an expression that reads only its own variables, with no `md.now()`, `md.today()`, `md.tz`, no document data, and none of the locale's functions (`md.number`, `md.currency`, `md.date`, `md.plural`, `md.list`). A host evaluates its type's `read`, `show` and `check` as pure expressions, through the processor's API: compiled once, evaluated against each value. Anything else in one is F024 when it is compiled. How the processor offers it (a compiled program and its evaluation) is a build design of the processor's, after this.

8. **Units and duration formats stay a host's.** `md.units` and `md.format` would make CompMD choose unit names, abbreviations and conversions per locale, which a host with its own value types already has. Revisit when documents ask for them.

## Tried on IN-6's examples

A duration typed as `1h 30m`, `1:30` or `90 min`, its value in minutes:

```cel
// read: text → optional(double)
md.captures(text.trim().lowerAscii(), "^(\\d+)\\s*h\\s*(\\d+)\\s*m$").optMap(g, double(g[0]) * 60.0 + double(g[1]))
  .or(md.captures(text.trim(), "^(\\d+):(\\d{2})$").optMap(g, double(g[0]) * 60.0 + double(g[1])))
  .or(md.captures(text.trim().lowerAscii(), "^(\\d+)\\s*min$").optMap(g, double(g[0])))

// show: double → string
int(value) >= 60 ? "%dh %dm".format([int(value) / 60, int(value) % 60]) : "%d min".format([int(value)])

// or, as a clock: 65 → "1:05"
"%d:%02d".format([int(value) / 60, int(value) % 60])

// check
value >= 0.0
```

A distance typed as `7.5 mi` or `12 km`, its value in miles:

```cel
// read
md.captures(text.trim().lowerAscii(), "^([0-9.]+)\\s*(mi|km)$")
  .optFlatMap(g, md.parseNumber(g[0]).optMap(n, g[1] == "km" ? n / 1.609344 : n))

// show
"%.1f mi".format([value])
```

## Gaps found

- **`int` from a matched group.** `int(g[0])` is an error on `""` (an optional group that took no part); the examples use `double`, which is too. A pattern with optional groups needs `md.parseNumber` on each, or separate patterns, as above.
- **Which variables a pure expression gets** (`text`, `value`, the type's own settings) is the host's to name; the spec only says nothing else is read.

## Open questions

1. Decision 2: is `md.captures`, an `md.` function, the right shape, or a method (`text.captures(pattern)`), as the strings extension's are?
2. Decision 6: the bound in the spec as a number, or only as "a processor MUST bound each evaluation", with 100 000 a note?
3. Decision 7: are the locale's functions out of a pure expression, or in it with `md.lang` fixed to `en`?
