# Reading and showing typed values in CEL

**Status: approved (2026-11-28, CR-202; CMD-467, from IN-6).** What CompMD's CEL profile (spec §8.2) adds so a host can describe a value type with a few expressions: `read` (typed text to a value), `show` (a value to its text) and `check` (a condition a value meets), each run for every value a document or a table shows, so deterministic, locale-free and cheap. Each decision becomes a spec change of its own, with its conformance cases.

## Decisions

1. **Optional values, as CEL has them.** The profile takes CEL's optional types: `optional.of(v)`, `optional.none()`, `x.?field`, `list[?i]` and `map[?key]`, and on an optional `hasValue()`, `value()`, `orValue(v)`, `or(other)`, and the macros `optMap(x, e)` and `optFlatMap(x, e)`. A reading that fails is then "no value", which the host shows as such, never an evaluation error (F024). The checker types them `optional(T)`.

2. **Patterns: RE2, as a literal.** The profile takes CEL's `text.matches(pattern)` and adds `text.captures(pattern)`, a method as the strings extension's are (settled in the review): an `optional(list(string))` of the pattern's groups when the whole of `text` matches it (`""` for a group that took no part), `optional.none()` when it doesn't. The dialect is RE2's, which every implementation can run in time linear in the text: no backreferences and no lookaround. The pattern MUST be a string literal, so it is checked, and compiled once, when the expression is (F024 for a pattern that isn't RE2). This lifts the reason §8.2 gives for leaving `matches` out: the dialect is named, and no pattern can be made slow.
   - *Not CEL's `regex.extract`:* it gives one group, and IN-6's examples need two or three.

3. **Text to a number, locale-free: `md.parseNumber(text)`.** An `optional(double)`: `text`, trimmed, when it is a decimal number (`-?digits(.digits)?`, an exponent allowed), and `optional.none()` otherwise; grouping (`1,000`), locale separators (`7,5`), `NaN` and `Infinity` are not numbers. `double(text)` stays as CEL has it.

4. **Formatting, locale-free: the strings extension's `format`.** `"%.1f %s".format([7.5, "mi"])` is `"7.5 mi"`. The verbs are `%s` (a value as interpolation writes it, §8.1), `%d` (an `int`), `%f` and `%.Nf` (a `double` with `N` decimals, 6 without), and `%%`. Each verb but `%%` takes a width, the least number of characters it writes, padded with spaces before it, or with zeros after a `0` for `%d` and `%f`: `"%d:%02d".format([1, 5])` is `"1:05"`, `"%5.1f".format([7.5])` is `"  7.5"` (settled in the review). Locale-aware display stays the job of `md.number`, `md.currency` and `md.date`, or the host's around the result.

5. **Durations need nothing new.** `duration("1h30m")`, their arithmetic with timestamps and their getters are in the profile already.

6. **A bounded evaluation, in the spec.** The spec gains: a processor MUST bound each evaluation, and stops one that runs past its bound with F024. A note gives the bound conformance assumes, which the processor already keeps: 100 000 steps, one a node, one a character or element built, one a pair compared. A processor MAY bound lower, on a small device, without breaking the spec (settled in the review).

7. **A pure expression: no render context.** The spec names it: an expression that reads only its own variables, with no `md.now()`, `md.today()`, `md.tz`, no document data, and none of the locale's functions (`md.number`, `md.currency`, `md.date`, `md.plural`, `md.list`), so a `show` is locale-free by construction and the host formats for the reader around its result (settled in the review). *Since CMD-493 (2026-12-01):* those functions given a locale as their last argument are pure, as are `md.parseNumber(text, locale)` and `md.parseDate(text, locale)`, so a `show` and a `read` may write and read in a language they name (`md.number(value, 1, "de-DE")`), with the same result for the same locale data. A host evaluates its type's `read`, `show` and `check` as pure expressions, through the processor's API: compiled once, evaluated against each value. Anything else in one is F024 when it is compiled. How the processor offers it (a compiled program and its evaluation) is a build design of the processor's, after this.

8. **Units and duration formats stay a host's.** `md.units` and `md.format` would make CompMD choose unit names, abbreviations and conversions per locale, which a host with its own value types already has. Revisit when documents ask for them.

## Tried on IN-6's examples

A duration typed as `1h 30m`, `1:30` or `90 min`, its value in minutes:

```cel
// read: text → optional(double)
text.trim().lowerAscii().captures("^(\\d+)\\s*h\\s*(\\d+)\\s*m$").optMap(g, double(g[0]) * 60.0 + double(g[1]))
  .or(text.trim().captures("^(\\d+):(\\d{2})$").optMap(g, double(g[0]) * 60.0 + double(g[1])))
  .or(text.trim().lowerAscii().captures("^(\\d+)\\s*min$").optMap(g, double(g[0])))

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
text.trim().lowerAscii().captures("^([0-9.]+)\\s*(mi|km)$")
  .optFlatMap(g, md.parseNumber(g[0]).optMap(n, g[1] == "km" ? n / 1.609344 : n))

// show
"%.1f mi".format([value])
```

## Gaps found

- **`int` from a matched group.** `int(g[0])` is an error on `""` (an optional group that took no part); the examples use `double`, which is too. A pattern with optional groups needs `md.parseNumber` on each, or separate patterns, as above.
- **Which variables a pure expression gets** (`text`, `value`, the type's own settings) is the host's to name; the spec only says nothing else is read.

## Tasks

Each a spec change (with its conformance cases and the changelog) and the processor's implementation:
1. Optional values (decision 1).
2. `matches` and `captures`, RE2 (decision 2).
3. `md.parseNumber` and `format` (decisions 3 and 4).
4. The bounded evaluation and the pure expression in the spec (decisions 6 and 7), then the processor's compiled-program API, a build design of its own.
