+++
id = "01a2137f-6599-77b2-9de4-304ff3710a98"
number = 139
title = "Hints and tests read the function catalog"
status = "approved"
tasks = ["CMD-408"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T16:17:25Z
updated = 2026-11-25T16:18:29Z
+++

Follow-up cleanup after CR-136, from the scan of the processor, renderer, sandbox and Developer Tools for what the catalog made unnecessary. The renderer and the sandbox had nothing to change.

## What to check

1. **`crates/processor/docs/positional-hints.md`**: the function hint is the catalog's entry. The design no longer names `Library::doc`, which is gone.
2. **Tests the macro made redundant.**
   - `every_function_is_described` is gone: `#[library]` refuses a function without a description or an overload.
   - The check that spec §8.2 names every function moved to `functions/tests.rs` (`the_spec_names_every_function`), reading `functions::all()`.
   - `a_function_or_a_macro_is_found_by_its_name` keeps the `indexOf` signature check.
3. **`md_names()`** is gone: it only wrapped `MdFunction::NAMES`.
4. **A function's hint is the catalog's `Function`.**
   - `Subject::Function { name, function }`: `FunctionHint` is gone, from Rust and from `@compmd/processor`'s types.
   - The Developer Tools' hint line (`devtools/src/hint.ts`) shows the signatures with param names, the description and the first example with its result: `e.g. [1, 2, 3].exists(x, x > 2) → true`.
5. **A function completion's detail is its signature**: the method's after a `.` (`string | list | map.size() → int`), the function's otherwise (`size(value: string | list | map) → int`). After `md.`, each function's signature replaces the word "function".

`cargo make ci` passes.
