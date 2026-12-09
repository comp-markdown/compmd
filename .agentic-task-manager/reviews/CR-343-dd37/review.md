+++
id = "01a249b3-64bc-74f8-b126-723519d7dd37"
number = 343
title = "Functions in expressions: the spec wording"
status = "approved"
tasks = ["CMD-595"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-06T04:53:43Z
updated = 2026-12-06T05:01:43Z
+++

The spec's wording for [functions in expressions](docs/expression-functions.md), approved in CR-336. **It needs the maintainer's go.**

## Gaps to decide first

1. **`slice` past the end.** `md.slice` clamped its bounds, so `md.slice(games, 0, 3)` on two games gave both. cel-go's `slice` fails there. The wording follows cel-go, as decision 1 says. The common "first N" then needs `xs.slice(0, math.least([3, size(xs)]))`. Alternatives:
   - the profile's `slice` clamps, which differs from cel-go;
   - keep `md.slice` and drop it from decision 2's removals.
2. **`math.least` and `math.greatest` on an empty list.** `md.min` and `md.max` gave `null`; cel-go fails. The wording follows cel-go, and the changelog says so.
3. **The cel-go release.** The wording says "at the release a revision of this spec names". A release needs naming when the revision is cut.
4. **Things the design didn't say, which I wrote as follows:**
   - a document never re-exports an imported function (§6.2), since its namespace would change;
   - a function signature outside `@compmd/core` is F009, since nothing implements it (§7.9);
   - a namespace that isn't a CEL identifier needs `as` (F009), as a component file's stem does;
   - a namespaced call is the function even where a variable has the namespace's name.

## What to check

- **§6.1 and §6.2:**
  - `import[].functions`;
  - `import[].as`, which names the namespace only;
  - `export.functions`.
- **§6.3:** functions resolve by namespace; two imports giving one namespace are F023 at the second import's `from`.
- **§7.9 (new):**
  - the fence, its header (`params` with CEL's `int`, `timestamp`, `duration`, `list<T>` and `map<T>`; `returns`; `doc`) and its body;
  - checked when defined; names; calls only; termination (F039);
  - lexical scope;
  - the three places functions come from, and the namespace rules;
  - core's function signatures;
  - an older processor; degradation.
- **§8.2:**
  - the extensions' list;
  - the removed rows;
  - `md.encodeUriComponent`;
  - the extensions' costs against the bound.
- **§10.2:** F009, F013, F021, F023 and F024 widened; F039 new.
- **§12.1:** a `functionDefinition` node; function types in a signature.
- **The companion:**
  - an entry's `functions`;
  - `functions` and `functionSummaries` in `packs.json`;
  - both schemas.
- **The changelog:** breaking for the seven removed `md.` functions, each with its CEL form; `slice` and `math.least`/`math.greatest` behave differently at the edges.
- **`llms.txt`:** the function table, the extensions, defined functions, and the stale "no regular expressions" line fixed.

## Not in this commit

- **The conformance cases** move to CMD-596 and CMD-597. The processor's tests check its function list against the spec's tables, and the guides' tests check chapter 26 against the catalogue. So the cases land where they pass.
- **CI is red** on `functions::tests` until CMD-596 is in, and on the catalogue checks until CMD-597 is in. Nothing is pushed in between.
