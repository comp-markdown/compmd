+++
id = "01a24f28-4f80-71e4-9696-05a3bcd541cc"
number = 368
title = "value() on an optional date checks as a date"
status = "approved"
tasks = ["CMD-613"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-07T06:19:31Z
updated = 2026-12-07T06:23:51Z
+++

`value()` on an `optional(date)` checked as `string`: the checker unwrapped an optional through `Type::cel()`, which makes a `date` a `string` (and an unbound type `dyn`). It now unwraps through a new `Type::bound()`, which changes only the unbound type to `dyn`, in the two places that lost the type: `value()`'s result (`library.rs`) and an optional list or map entry `[?d]` (`check.rs`).

Left as it was: `check.rs`'s `unwrapped` for a select or an index on an optional, since a `date` can be neither selected nor indexed.

To check: the new test, `an_optional_s_value_has_its_own_type_a_date_included` (the item's four cases, `md.date` on it, `[?d]`, and `optional.none().value()` still `dyn`). One effect: `[?d, "x"]` is now `list(dyn)`, not `list(string)`, as any list of a date and a string is. The spec already says an optional is `optional(T)` and lists `value()` among CEL's optional methods, so it needs no change.
