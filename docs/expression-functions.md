# Functions in expressions

**Status: approved (2026-12-06, CMD-588, CR-336), and built in the processor's 0.17.0 (spec draft 28).** Which functions a document's expressions (spec §8.2) may call, beyond the
profile's today: CEL's common extensions, one function of CompMD's own, `md.encodeUriComponent`, and functions a
document, a file beside it or a pack defines, imported and exported as components are. Asked by the maintainer in
CR-333, from the qr-code pack, whose `qr-email` needs percent-encoding and whose definitions repeat long escaping
chains. Nothing here is built until it is reviewed.

**Terms.** The **profile** is the exact list of what an expression may use (spec §8.2); a processor provides all of it
and nothing more, so a document computes the same everywhere. A **CEL extension** is one of cel-go's extension
libraries, which cel-cpp and cel-java share in part. A **defined function** is a function written in CompMD, as a
`compmd` component is: a name, typed params, a return type and a body, the body one expression.

## Decisions

1. **CEL's common extensions join the profile, by their CEL names and meanings** (settled in CR-333), all but
   encoders and `bytes`, and `type()`, `dyn()`, `uint()` and protobuf:

   | Extension | What joins | Notes |
   |---|---|---|
   | bindings | `cel.bind(name, value, expr)` | a local name, evaluated once |
   | lists | `l.sort()`, `l.sortBy(x, key)`, `l.distinct()`, `l.flatten()`, `l.flatten(depth)`, `l.slice(start, end)`, `l.reverse()`, `l.first()`, `l.last()` (optionals), `lists.range(n)` | `sort` and `sortBy` stable; `sortBy` a macro, as cel-go's |
   | math | `math.round`, `math.ceil`, `math.floor`, `math.trunc`, `math.abs`, `math.sign`, `math.greatest(…)`, `math.least(…)`, `math.isNaN`, `math.isInf`, `math.isFinite` | `round` half away from zero, as cel-go's; the bit operations left out |
   | strings | `s.reverse()`, `strings.quote(s)` | the rest is in the profile already |
   | comprehensions | `m.all(k, v, …)`, `exists(k, v, …)`, `exists_one(k, v, …)`, `transformList(i, v, …)`, `transformMap(k, v, …)`, `transformMapEntry` | two-variable forms over lists (index, element) and maps (key, value) |
   | regex | `regex.replace(s, pattern, replacement)`, `regex.extract(s, pattern)`, `regex.extractAll(s, pattern)` | RE2, the pattern a string literal compiled when checked, as `matches` and `captures` are |
   | sets | `sets.contains(a, b)`, `sets.equivalent(a, b)`, `sets.intersects(a, b)` | |

   Each costs against the evaluation bound (spec §8.2) as what it builds and compares: a step per element sorted,
   flattened, ranged or compared, a step per character a regex reads, as `md.` functions already count. A function's
   exact behaviour is cel-go's at a release the spec names, with conformance cases for its edges (an empty list, a
   `NaN`, a negative range, a pattern that matches nothing).

2. **The `md.` functions CEL's extensions repeat are removed** (asked in CR-336): `md.sort`, `md.sortBy`,
   `md.reverse`, `md.slice` and `md.unique`, for `sort()`, `sortBy`, `reverse()`, `slice()` and `distinct()`;
   `md.min` and `md.max`, for `math.least` and `math.greatest` on a list. One way to write each, CEL's, which a reader
   who knows CEL already knows. A call to a removed one is F024 (*unknown function*) with the CEL form as its fix, so
   an editor rewrites it in one step. This breaks documents that call them, which a draft may (spec §1): the
   changelog says so. The repository's own uses (the guides, the website, the playground's tour, the spec's examples)
   are rewritten in the same change.

3. **`md.encodeUriComponent(text)`**, CompMD's own: `text` percent-encoded as one component of a URL, its UTF-8 bytes,
   leaving only `A–Z a–z 0–9 - _ . ! ~ * ' ( )` as they are, as JavaScript's `encodeURIComponent`. A string with an
   unpaired surrogate can't occur (CompMD strings are Unicode scalar values), so it never fails.

4. **Functions are defined as components are: a fence in a `.comp.md` file.**

   ````md
   ```compmd function=wifiEscape
   params:
     text: string
   returns: string
   doc: Escapes the characters a Wi-Fi QR code's fields escape.
   ---
   text.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace(":", "\\:").replace("\"", "\\\"")
   ```
   ````

   - **The header** is a signature (spec §7.3) with `params` (the §7.3 types, and CEL's: `int`, `timestamp`,
     `duration`, `list<T>`, `map<T>`), `returns` and `doc`; no slots, no box. **The body** is one expression over the
     params, which may use `cel.bind` and call the profile's functions and other defined functions. It sees nothing
     else: no `md.doc`, `md.data`, `md.input`, `md.now()` (a function is pure; what it needs is a param).
   - **Checked when defined**: the body against the params' types, its type against `returns` (F024, at the body).
   - **The name** is a CEL identifier in lower camel case, written alone in the fence: the fence never names a
     namespace, which comes from where the function is imported (decision 5). It can't be a CEL function's or a profile
     function's name (F013).
   - **Calls only** (settled in CR-336): a defined function is called as `qrCode.wifiEscape(network)`, never as a
     method, `network.wifiEscape()`, so a method is always CEL's.
   - **Termination**: a function's calls form no cycle, recursion included (F0xx, new, at the call that closes it), so
     every call ends. Its work counts against the evaluation bound of the expression that calls it.

5. **Where they come from, as components, and their namespaces** (settled in CR-336). A function is called with the
   namespace of where it comes from:
   - **A pack's**: the pack exports it (`md.export: { functions: [wifiEscape] }`), a document imports it by name, and
     its namespace is the pack's name after its scope, in lower camel case: `@comp-markdown/qr-code` is `qrCode`.

     ```yaml
     md:
       import:
         - from: "@comp-markdown/qr-code@1"
           functions: [wifiEscape]
     ```

     `qrCode.wifiEscape(md.doc.network)`.
   - **A file of the project's**, imported as a pack is (`- from: ./text-functions.comp.md`, `functions: [slug]`): its
     namespace is its file name without `.comp.md` and a trailing `-functions`, in lower camel case, so
     `text-functions.comp.md` is `text`, and the call `text.slug(md.doc.title)`.
   - **`as` renames the namespace** of an import's functions, for a shorter one or when two imports would give one
     (`as: qr`, `qr.wifiEscape(…)`). It names the functions' namespace only: the same import's components keep `names`
     and their own `as`. Two imports giving one namespace is F023 at the second, with `as` as the fix.
   - **A document's own functions** are called bare, `slug(md.doc.title)`: no import names them, and they can't clash
     with an import's, which are always namespaced.
   - **`@compmd/core`'s are `md.`**: core is a pack whose namespace is `md`, which every document has, as it has core's
     components, and can't import or rename, so `md.` means the same everywhere; no pack exports into it (F013). Core
     declares each of its functions with a fence, as it declares `box`: one the processor implements natively with a
     signature fence (```` ```compmd function=encodeUriComponent signature ````, with `params`, `returns` and `doc`, as
     a host-implemented component has, spec §7.3), one simple enough to write in CompMD with its body. A document
     can't tell which it calls. Today's `md.` functions stay native (their costs are counted exactly, spec §8.5) and
     gain signature fences, so hover, completion, the guides' lists and the index read core's functions as they read a
     pack's; a new one is written in CompMD when its body is one short expression.
   - A function a document calls and doesn't define or import is F024 (*unknown function*), with the import that would
     bring it as a fix where the project or an installed pack has one, as for a component.
   - **No `.cel` file format**: CEL has no syntax for definitions, so a file of functions is a `.comp.md` holding only
     function fences, which reads in any Markdown viewer as their code and docs. Its name says what it holds:
     `text-functions.comp.md`.

6. **A processor that doesn't know a function** (an older one) reports F024 where it is called, and the expression's
   use falls back as any failed expression does (a component's fallback, `:value`'s fallback text). Nothing else in the
   document changes.

7. **The pack index lists a pack's functions beside its components** (settled in CR-336), so a pack of only functions
   is found as any other:
   - **An entry** (companion §6.5) gains `functions`, each `{name, signature}`: its params, `returns` and `doc`, as
     the parse tree writes the fence, as `components` has each component's signature.
   - **`packs.json`** (companion §6.3) gains `functions`, their names, and `functionSummaries`, each `{name, summary}`
     with the first line of its `doc`, so a list shows them without reading the entry.
   - **The website**: a pack's card and page show a *Functions* section after its components, each function as it is
     called with its types (`qrCode.wifiEscape(text: string) → string`) and its summary. Its search finds a pack by a
     function's name, and the language server offers an installed pack's functions as it offers its components.
   - No `functions` category: a pack's category stays what it is about (`text`, `data`).

## The spec's change

- §8.2, *Profile*: the extensions' list (decision 1), the removed `md.` functions out of the table (decision 2),
  `md.encodeUriComponent` in it.
- §7 (or a new §7.9, *Functions*): the fence, its header and body, checking, names, termination (decisions 4, 6).
- §6 (imports and exports): `functions` beside `names`, the namespaces and `as` (decision 5); `@compmd/core`'s
  functions as `md.`, each declared by a fence.
- §10.2: the new diagnostic for a cycle of calls; F013, F023 and F024's descriptions widened.
- The companion: an entry's `functions` (§6.5) and `packs.json`'s `functions` and `functionSummaries` (§6.3), with
  their JSON Schemas (decision 7).
- The changelog's entry: breaking for a document that calls a removed `md.` function (decision 2), with its CEL form
  named for each; otherwise every document that was valid computes the same, and a document that named a param or an
  `as` like a new function (`sort`) is unaffected, since functions and variables are apart in CEL.
- Conformance: a `pure/` case per extension and its edges; `pure/encode-uri-component`; `definitions/function`,
  `resolve/function-import` (a file's, a pack's, renamed with `as`, two imports of one namespace F023),
  `validate/function-F024` (a body of the wrong type, an unknown function), `validate/function-cycle`, and an F013 for
  a reserved name.

## The tasks that build it, once agreed

1. The spec's change, its changelog entry and conformance cases.
2. The processor: the extensions and `md.encodeUriComponent` in the evaluator and the checker, with their costs; the
   removed `md.` functions out, F024 with the CEL form as the fix; the repository's uses rewritten.
3. The processor: defined functions (the fence, checking, imports and exports, cycles).
4. The language server: completion, hover and signature help for the new and defined functions; go to a function's
   definition.
5. The guides (the Author's Guide's chapter on values and expressions, and the syntax at a glance), and the editors'
   grammars for the fence.
6. The pack index: the builder writes a pack's functions into its entry and `packs.json`; the website's cards, pages
   and search show them (decision 7).
7. CMD-589, `qr-email`, and the qr-code pack's definitions on `cel.bind` and a `qrEscape` function of its own.
