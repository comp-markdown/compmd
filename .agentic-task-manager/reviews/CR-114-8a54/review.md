+++
id = "01a20e97-fb12-7032-a8c1-81d374118a54"
number = 114
title = "Processor: the checker knows a date (spec §8.2)"
status = "approved"
tasks = ["CMD-398"]
author = "claude:e419ca2a"
reviewers = []
created = 2026-11-24T17:26:10Z
updated = 2026-11-24T17:41:59Z
+++

The checker tells a date from other strings, so a host that types an expression on its own can see that its result is a date. This is the first half of the request for expressions outside a document; CMD-399 makes the API public.

## Spec (as you decided)
- §8.2, *Dates and times*, gets a paragraph:
  - a value declared `date`, and what `md.today`, `md.dateOf`, `md.addDays` and `md.startOf` give, have the type `date`;
  - that type is a `string` to every operator and function;
  - a conditional of two dates is a date, and a date with another string is a `string`.
- The changelog entry is under Unreleased. It is not breaking.

## One change from the task's plan
The task said to treat a date "as a grammar string". It isn't one now: the checker lets grammar strings take only `==`, `!=` and concatenation, and a date needs `<`, `>=`, `startsWith`, `size` and the rest. `s.date >= md.input.from` must keep checking. So a date is a variant of its own, `Type::Date`, with one rule: `Type::cel()` gives `string` for it. The operators, the overload matcher, map keys and `fits` all go through `cel()`.

## What changed
- `cel/types.rs`:
  - `Type::Date` and `Type::cel`;
  - `Type::declared(date)` is `Date`;
  - `fits` compares `cel()` types;
  - `join` makes a date with a string a `string`, and two dates a date;
  - it is written `date`.
- `cel/ops.rs`: arithmetic, `takes` and `ordered` go through `cel()`.
- `cel/check.rs`: map keys go through `cel()`.
- `cel/overload.rs`: `Param::takes_type` goes through `cel()`, there is a new `Returns::Date`, and an editor's signature reads `md.today() → date`.
- `md.rs`: `today`, `dateOf`, `addDays` and `startOf` return `Returns::Date`.

Messages now name `date` where they named `string` for a date: `'-' can't be applied to date and int`. No conformance case changed.

## Tests
- `types.rs`: `cel`, `fits` both ways, and `join`.
- `cel/tests/errors/operators.rs`:
  - the four functions, a `date` input and a conditional of two dates are dates;
  - comparison with dates and with strings, `==`, concatenation (a string), `startsWith`, `size`, `md.daysBetween` and a date as a map key all check;
  - a date with `'never'` is a string;
  - `since - 1` is refused.
- Every existing test and conformance case passes unchanged.
