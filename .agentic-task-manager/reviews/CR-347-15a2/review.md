+++
id = "01a24a04-3d16-7704-9d53-bcf741d715a2"
number = 347
title = "Defined functions in the processor, and W132"
status = "approved"
tasks = ["CMD-597"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T06:22:01Z
updated = 2026-12-06T06:23:56Z
+++

The processor does what spec §7.9 says: functions a document defines, imports and exports. It also has the W132 rule you settled: a namespace wins over a variable, for the extensions' namespaces too, and a variable named as a namespace is W132. Two commits: db37ce0 has the spec change for W132, c570d55 the code.

**Checks:**
- clippy and `cargo test -p compmd` are clean; coverage is 99.01%;
- the WebAssembly build works;
- the guides' 303 tests pass: chapter 26's catalogue has F039 and W132;
- the website's 222 tests pass.

## What it does
- **Fences:** ```` ```compmd function=<name> ```` fences, and their signature fences, become `functionDefinition` nodes. Types are §7.3's plus `int`, `timestamp`, `duration`, `list<T>` and `map<T>`.
- **Checked when defined:**
  - F009 for the header or the name;
  - F013 for a duplicate, a reserved word or a profile function's name;
  - F037 for a type that isn't one;
  - F024 at the body: a type against `returns`, or anything the body may not use;
  - F039 at the call that closes a cycle.
- **Imports and exports:** the namespace rule and `as`, F023, F021 and `export.functions`.
- **Calls:** `name(…)` and `ns.name(…)` work in every expression. Each step of a call's evaluation counts against the calling expression's bound.
- **`@compmd/core`:** a signature fence for each of the 17 `md.` functions, with a test that each matches the native function.
- **Conformance:**
  - `definitions/function` and `resolve/function-import`;
  - `validate/function-F024`, `validate/function-cycle-F039` and `validate/function-names-F009-F013`;
  - `validate/namespace-variable-W132` and `pure/math-namespace-over-variable`.

## Choices the spec doesn't settle
1. **Every param is given.** A `?` or a default in a function's params changes nothing for a call.
2. **W132 covers only what the spec names:** an `as`, a `compmd` definition's param and an input. A function's own params and a template slot's `as` aren't checked.
3. **An import named like an extension.** If an import's namespace is also an extension's (`as: math`), a function the import lacks falls back to the extension's (`math.abs`). Should it be F024 instead?
4. **`optional`** wins over a variable named `optional` too, but W132 covers only the six namespaces §8.2 lists.
5. **An import's `functions`** lists names only: no `{name, as}` form.
6. **Stages:** F039 is a resolve diagnostic, and F024 in a body a validate one, since §11 doesn't place F039 in a stage.
7. **A failed or pending import** keeps its namespace with no functions in it, so a call to it is F024 "unknown function".
8. **A cycle of two functions:** in an even/odd pair, `odd` gets F039 and `even`'s call to it is F024, since `odd` isn't defined.
9. **Not built:**
   - no fix that adds an import for an unknown function, since there is none for components (F002) either;
   - core's signature fences document the `md.` functions but don't run them, so `md.` calls are still native.
10. **What core's fences can't express**, each noted in its fence's `doc`:
    - `md.date`'s timestamp form;
    - `md.plural`'s optional locale;
    - the optional results of `parseNumber` and `parseDate`, written `returns: json`.
11. **Input defaults** can call the document's functions.

## Public API
- **New:** `cel::{DocumentFunction, FunctionScope}`, `md::DocumentSignatures`, `Md::with_functions`, `cel::Type::of_function`, and default `defined()` on `FunctionTypes` and `Functions`.
- **Tree:** `FunctionDefinition`, `FunctionSignature`, `FunctionParam`, `FunctionType` and `CelTypeName`. `Node::FunctionDefinition` breaks exhaustive matches.
- **Codes:** F039 and W132.

## What to check
- **Parsing:** `parse/functions.rs` and `tree/functions.rs`.
- **Imports and core:** `resolve/load/functions.rs` and `resolve/core_functions.rs`.
- **Calls:** `cel/document_function.rs`, `cel/function_scope.rs` and `cel/namespaces.rs` (which now resolves a namespace before a variable), and `md/document_signatures.rs`.
- **The fences:** `core.comp.md`.
- **Conformance:** the cases above.
