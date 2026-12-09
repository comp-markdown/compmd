+++
id = "01a21386-cf75-72c1-b9b7-1d43bd0c5d02"
number = 140
title = "The functions of each type, offered after a dot"
status = "approved"
tasks = ["CMD-409"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T16:25:31Z
updated = 2026-11-25T16:28:28Z
+++

The functions a value of each type is called with, `value.f(…)`, from the catalog, and offered after a `.`.

## What to check

- **`compmd::functions::of_type(&ty)`** (`functions/by_type.rs`): CEL's methods whose receiver takes the type, then the comprehensions for a list, a map or a record.
  - A `date` takes what a `string` takes.
  - `dyn` takes them all.
  - A number, a `bool` or `null` takes none.
  - It is read from the definitions' receivers, so nothing is listed twice.
- **Completion after `x.`** (`hints/expression.rs`) offers the type's methods after the value's fields, each with its method signature as detail (`string.startsWith(prefix: string) → bool`). After `md.`, still the `md.` functions.
- **The comprehensions' receiver** is written `list | map`, since they range over a map's keys too (spec §8.2).
- **Tests:**
  - A timestamp's and a duration's getters are exactly those spec §8.2 lists, read from the spec.
  - Each type takes its methods (`join` only for a list of strings), and nothing outside the profile or `LEFT_OUT`.
  - Completion after `.` on a string, a list of strings and a number.
- **Not done:**
  - `bytes`: the profile has no bytes type; spec §8.2 refuses `bytes`.
  - No new WebAssembly export: editors get these completions through the hints, and each catalog signature names its receiver.

`cargo make ci` passes.
