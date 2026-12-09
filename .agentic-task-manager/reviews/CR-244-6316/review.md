+++
id = "01a22f29-5b41-7023-9e73-fd457ab16316"
number = 244
title = "Locale functions given a locale, pure, and reading by a locale"
status = "approved"
tasks = ["CMD-493"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-01T01:12:49Z
updated = 2026-12-01T05:40:54Z
+++

Locale functions that take a locale, pure, and reading by a locale (CMD-493), as you settled on 2026-12-01: pure means the same result for the same locale data; dates read the short numeric style and ISO; a tag that isn't BCP 47 is F024, at compile time for a literal.

**Spec (§8.2), with its changelog entry.** Please check the wording, especially the details I had to decide:
- **Forms with a locale last:** `md.currency(n, code, locale)`, `md.number(n, digits, locale)`, `md.date(d, style, locale)` for a `date` only (a timestamp needs a time zone, which a pure expression has none of), `md.plural(…, locale)` in both forms, and `md.list(list, kind, locale)`. The list needs the kind written out (`"and"`), because `md.list(list, "or")` already takes a string second.
- **`md.parseNumber(text, locale)`:** the locale's minus sign or `-`; digits ungrouped, or grouped exactly where the locale groups (`12,34,567` in `en-IN`); a fraction after its decimal separator. A space is read for a no-break space, and an apostrophe and a right single quotation mark for each other. Anything else is none: a group in the wrong place, an exponent, a currency symbol.
- **`md.parseDate(text, locale)` (new):** ISO, or the locale's short style in the Gregorian calendar and digits 0 to 9, a space in it matching any spaces or none. A day and a month have one or two digits; a year has four, or two for 2000 to 2099. That last rule is so a `show` with `md.date(d, "short", "en-US")` (`10/21/26`) reads back.
- **Pure expressions:** the formatting functions are allowed only with a locale. The paragraph says a call given a locale gives the same result for the same values and the same locale data.

**Processor:**
- The purity check accepts a function that reads the locale only when the overload the argument types select takes a `locale` last (`md::takes_locale`). A literal tag is checked when compiled (`md::check_locale`); one from a variable fails when evaluated.
- `src/md/reading.rs` learns each locale's shape from how it writes `1234567.25` and 2033-11-22, in Latin digits, so reading uses the same CLDR data as writing.

**Conformance:** `pure/locale-given`, `pure/locale-read-number`, `pure/locale-read-date`, `pure/locale-not-a-tag`.

**Docs:** the Author's Guide (chapters 8 and 23), the processor's pure-expressions design, the typed-values design, and the WebAssembly README.

**Tests:** all processor tests pass, conformance included; clippy is clean. `cargo make ci` is running.
