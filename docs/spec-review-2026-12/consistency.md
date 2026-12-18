# CompMD spec v1.1: internal consistency review

Reviewed, read start to end: `spec/compmd-spec-v1.md` (2029 lines), `spec/compmd-registry-v1.md` (159 lines), `spec/llms.txt` (515 lines). Skimmed: `spec/CHANGELOG.md` (headings, the header and the entries from 1.0-draft.30 to 1.1). Conformance: directory names, `traceability-codes.csv`, `traceability-sections.csv` (the rows not `cases`), `excluded-sections.toml`. No case file and no implementation was read.

"Spec L123" is a line of `spec/compmd-spec-v1.md`; "companion", "llms" and "changelog" name the other three files. Quotes are exact fragments.

Counts: 2 high, 20 medium, 24 low.

---

## High

### C-1. A failed remote fetch with a `fallback`: F026 or no diagnostic
- Severity: high. Confidence: likely.
- Places:
  - Spec §8.6, L1276: "A failed fetch uses `fallback` if present; otherwise it is F026 and the data is `null` (…), in either mode: strict mode fails processing on it".
  - Spec §8.6, L1215 (host sources): "A processor that doesn't provide the source reports F026 and uses `fallback`, or `null`".
  - Spec §8.6, L1213: host data has "the same `schema`, F026, F027 and `fallback` rules".
  - Spec §8.6, L1274: "it is disallowed (F028), and the document renders with the `fallback`".
  - Spec §10.3, L1697: "F026 for data, F028, F031 | The data is its `fallback` file if given, otherwise `null`".
  - Conformance case name: `expand/local-source-fallback-F026`.
- Conflict: L1276 reads as "fallback present, no F026; no fallback, F026". L1215, L1274 and the recovery row report the code and then use the fallback. In strict mode ("any `F` error fails processing", L1582) the two readings differ: a document with a remote source that is down and a fallback file either passes or fails.
- Fix: say once, in §8.6 *Remote data*, that a failed source is always F026 (or always silent when a fallback exists), and make L1276 and L1215 use the same sentence. The recovery table and the case name suggest "F026 is reported, the fallback is used".

### C-2. The React and Svelte bindings don't carry `open`, `expand`, `expanded`, `frame` and `lang`
- Severity: high. Confidence: certain (that the texts disagree).
- Places:
  - Spec §7.4, L626–643: the context has `set`, `open`, `expand`, `expanded`, `frame`, `fallback`, `headingLevel`, `scheme`, `fit`, `type`, `lang`, `fail`, `busy`, `host`.
  - Spec §7.6, L715 (column heading): "Items, instances, `set`, `fallback`, `headingLevel`, `scheme`, `fit`, `type`, `fail`, `busy`, `host`".
  - Spec §7.6, L717 and L718: "a `compmd` prop: `{slots, set, fallback, headingLevel, scheme, fit, type, fail, busy, host}`".
  - llms L382: "`compmd` is `{slots, set, fallback, headingLevel, host}`".
- Conflict: §7.4 says a component "calls `expand` from it" (L671), `open(param)` (L670), `frame(url, allow)` (L672) and reads `context.lang` (L652). The binding table, which is the only place that says what a React or Svelte component receives, lists none of the five. A binding written from §7.6 gives a React component no way to offer a file or show a provider's page; one written from §7.4 does.
- Fix: the `compmd` prop is the whole context but `params` (which are props) and the slots the binding maps; write the table's cell as that, or list all members. Update llms L382.

---

## Medium

### C-3. F024's recovery is given three ways, and an expression in a param fits two of them
- Severity: medium. Confidence: likely.
- Places: spec §10.3, L1692 "F009, F024 in a param | The param is treated as absent: its default is used, or the component renders its fallback if the param is required"; L1693 "F014, F024 in an interpolation | The interpolation is shown as written"; L1695 "F024 in an evaluation | The component renders its fallback". §8.2 L926: "Computation happens only in expressions on component lines"; L1010: "Any parse, type or evaluation error is F024".
- Conflict: every expression is a param value, so an evaluation error is both "F024 in a param" (the param is absent, the default is used, the component still renders) and "F024 in an evaluation" (the component renders its fallback). For an optional param the two rows give different output. "F024 in an interpolation" is also unclear: an interpolation is a path, and the only F024 there is a list, a map or a host object written into text (L901, L903).
- Fix: split by when it is found (check: the param is absent; evaluation: the component's fallback), or say one rule for both, and name the interpolation case as "a value that can't be written".

### C-4. Fifteen codes have no stage, though a stage "reports only the diagnostics listed for it"
- Severity: medium. Confidence: certain.
- Places: spec §11, L1736: "Each stage needs only what its row lists, and reports only the diagnostics listed for it." The table (L1740–1745) lists no F037, F039 or W122 to W134. §10.5, L1730: "`stage` is the stage that found it".
- Conflict: F037, F039, W122, W123, W124, W125, W126, W127, W128, W129, W130, W131, W132, W133, W134 are defined in §10.2 but belong to no stage, so a parser-only tool can't tell whether it owes them, and the machine format's `stage` has no value for them. The conformance areas hint at the intent (`resolve/unknown-type-*-F037`, `resolve/print-unknown-W122`, `validate/function-cycle-F039`, `validate/…-W123` to `W132`, `expand/host-objects-W128-F026`, `expand/file-params` for W134). The stage-2 F009 note "(a code renderer's `code`, a font's declaration)" also leaves out the import `integrity` on a range (L363; case `resolve/integrity-on-range-F009`) and a function's header (L833).
- Fix: add the fifteen codes to the table. Also name the `stage` values the JSON takes (the example has `"validate"`; 4a and 4b have no stated spelling).

### C-5. The canonical-form example formats a line the recognition rules reject
- Severity: medium. Confidence: certain.
- Places: spec §3.3, L220: "`:::card   {title="A"   tone=warn}` becomes `::: card {title="A" tone=warn}`". Spec §3.2 rule 7, L212: "matches no CompMD form, such as `:::card` or `:: /card`, is a **malformed component line**. Processors MUST report F016". §3.1 L165: `container-open  = ":::" 1*WSP name`. Case `lines/no-space-after-colons-F016`. llms L430.
- Conflict: §3.3 says a formatter "changes only whitespace" and "keeps a document's meaning", then shows it turning an F016 line (plain text after recovery, L1683) into a container opener.
- Fix: start the example from a valid line, such as `:::   card   {title="A"   tone=warn}`.

### C-6. Degradation rule 3 says component lines never change the surrounding parse; W108 exists because they do
- Severity: medium. Confidence: certain.
- Places: spec §14, L1883: "Component lines never change how the surrounding Markdown parses". Spec §3.2, L207: "plain renderers read it as part of the paragraph, which can change the structure around it (for example, join two lists that CompMD reads as separate)". Spec §14, L1904 repeats the W108 text.
- Conflict: a "MUST keep all author content readable" contract (L1879) lists as a rule something the same section says is false without blank lines.
- Fix: qualify rule 3: "A component line separated by blank lines never changes …".

### C-7. `if`, `each`, `value` and `box` are "Keywords", and "there are no keywords"
- Severity: medium. Confidence: certain.
- Places: spec §6.3, L419: "**Keywords.** `if`, `each`, `value` and `box` are fixed for a major version: no document may define, import, export or rename to them (F013)". §10.2 L1601: "a keyword (`if`, `each`, `value`, `box`)". Spec §8.3, L1018: "two ordinary `@compmd/core` containers, `if` and `each`. … there are no keywords." llms L179: "`if`, `each` and `value` are ordinary `@compmd/core` components."
- Conflict: one term used and denied. "Ordinary" also misleads: every other core component can be shadowed with W112 (L420), these four can't.
- Fix: keep "keyword" for the reserved names in §6.3, and reword §8.3 to "no control-flow syntax of their own: they are core components whose names are reserved (section 6.3)".

### C-8. The default of `lang` and `dir`: `en` and its direction, or where the document is shown
- Severity: medium. Confidence: likely.
- Places: spec §2.1, L98: "defaults to `en` (`md.lang`)"; L99: "defaults to the direction of `lang`'s script … the expanded tree's root carries both (section 12.3)". Spec §12.3, L1801: "The root has the document's `lang` and `dir` when it writes `md.lang` or `md.dir` … A document that writes neither has neither, and keeps the language and direction of where it is shown." Spec §7.4, L652: "or the language of where the document is shown; `en`, `md.lang`'s default, when none says".
- Conflict: (a) L99 says the root carries both, L1801 only when written. (b) For a document that writes neither, the direction is `ltr` by L99 (the script of the default `en`) and the host page's by L1801. (c) The formatting functions write in `en` (L1001) while the page and `context.lang` may be the host's language, so one render has two languages; if that is intended, §2.1 should say that the default applies to expressions only.
- Fix: in §2.1 say "defaults to `en` for expressions and formatting; a document that writes neither is shown in the language and direction of where it is shown (section 12.3)", and drop "carries both".

### C-9. F035 is defined for an import's `integrity` only, but used for the registry's hash too; a mismatching built module is W121 or F035
- Severity: medium. Confidence: likely (F035 scope), unsure (W121).
- Places: spec §10.2, L1623: "F035 | Pack does not match its import's `integrity` hash | the `integrity` key". Companion §3, L41: "MUST check it against the integrity the registry's metadata gives for it (`dist.integrity`) and, when the import pins one, against the import's `integrity` (F035 when either doesn't match)". Spec §6.4, L444: "from files checked against the pack's integrity when the processor got them (F035)". Spec §7.6, L739: "a built module whose file doesn't match its hash are W121"; §10.2 L1648: "a built module that doesn't match its file".
- Conflict: an import of a range has no `integrity` key, so the catalog gives no condition and no place for the F035 the companion requires. And a built module that isn't what the pack published is F035 by L444 and W121 by L739; no per-file hash is defined, so "its hash" has no referent.
- Fix: catalog: "Pack does not match the hash its registry publishes, or its import's `integrity`", reported at the `integrity` key or the `from`. Say which hash L739 means, and which code wins.

### C-10. The companion's library-pack example contradicts itself after the 1.1 change
- Severity: medium. Confidence: certain.
- Places: companion §5, L60: "(`@kit/three@1.2.0` holds three.js 0.170.0)". Companion §5, L62: "by naming it in `peerDependencies` (`"@kit/three": "^0.170"`)". Changelog L9 (1.1): "A library pack's version is its author's".
- Conflict: `^0.170` doesn't match 1.2.0, so by L63–64 the example pack gets W121. The range is left from when a library pack took its library's version.
- Fix: `"@kit/three": "^1.2"`.

### C-11. Which characters a bare value can't hold is said three ways
- Severity: medium. Confidence: certain.
- Places: spec §3.1, L183: "any Unicode character except white space, DQUOTE, "(", ")", "[", "]", "{" and "}"". L193: bare "| the next white space or `}`". L197: "A bare value can't contain `(` or `{`". §10.2 L1599: "a character a bare value can't hold". llms L121 follows the grammar.
- Conflict: `src=a[1].csv`, `x=a)b` and `x=a"b` are F011 by the grammar, and valid by the table and the bullet.
- Fix: make L193 and L197 say what the grammar says (the grammar and llms agree, and the case `params/paren-in-bare-F011` exists).

### C-12. Enum members are names, yet a member with spaces is shown
- Severity: medium. Confidence: certain.
- Places: spec §7.3, L556: `enum      = name 1*( *WSP "|" *WSP name )`. L590: "Enum members are names, written without quotes … A member with spaces needs the whole declaration quoted (`status: '"to do" | done = done'`)".
- Conflict: `"to do"` is not a `name` (L177), and it is written with quotes in the same bullet that says members are written without them.
- Fix: either drop the sentence and the example, or extend the grammar (`enum-member = name / quoted`) and say how such a member is given (`status="to do"`).

### C-13. Is a percentage a length?
- Severity: medium. Confidence: likely.
- Places: spec §9.2, L1413: "a length, a percentage or `auto`"; L1440 the same. Spec §9.4, L1558: "**Lengths** are `px`, `rem`, `em` and `%`." L1556: spaces are "a token … or a length". L1419, L1423, L1430: "or a length". llms L298: "a length (`px rem em %`)", L289: "(`auto` or a length)".
- Conflict: §9.2's table treats a percentage as a separate thing that only `width`, `height`, `min-width`, `max-width` and the insets take; §9.4 makes `%` a length, so `gap=5%`, `border-radius=50%`, `font-size=120%` and `letter-spacing=5%` are valid by §9.4 and F009 by the table's reading.
- Fix: define "length" once (with or without `%`) and write each row with that word.

### C-14. `fit.sized` is used but not in the contract's type
- Severity: medium. Confidence: certain.
- Places: spec §7.4, L637: "fit: { mode: "contain" | "cover" | "fill", x: 0 | 0.5 | 1, y: 0 | 0.5 | 1 }". L650: "`fit.sized` is whether the author sized the box: `true` when …".
- Fix: add `sized: boolean` to the type.

### C-15. Whether an inline component takes the common params
- Severity: medium. Confidence: likely.
- Places: spec §9.2, L1409: "Any container or leaf (built-in or not) accepts these params, applied to its outer box". §1.1 L30: "Every component invocation that is a block has one *outer box*". Spec §7.2, L536: an inline invocation "is one inline box, styled by the fence's params under the caller's". L1463: "`:badge[new]{text-transform=uppercase}`". L1466: "On an inline box … it is W130". llms L287 "on any container or leaf", L292 the same inline example.
- Conflict: §9.2 limits the common params to containers and leaves; §7.2, the type example and W130 give them to inline uses. Nothing says whether an inline host-language component has a box that takes them, or which of them mean something inline (`width`, `inset-*`, `fill`, `grid-area`).
- Fix: in §9.2 say which params an inline box takes, for `compmd` and host-language components.

### C-16. Raw HTML depends on a document the user "doesn't trust", which nothing defines
- Severity: medium. Confidence: likely.
- Places: spec §2.3, L143: "A processor MUST NOT render raw HTML from a document its user doesn't trust; by default it sanitizes it with an allowlist like GitHub's (…) or shows it as text." Spec §15, L1914: trust levels are for "Code from a host-language component"; "a document can never raise one". L1956 uses "documents it trusts" for another rule. Companion L158: "raw HTML as the spec treats it (spec §2.3)". llms L418: "Raw HTML is sanitized".
- Conflict: a MUST NOT hangs on a term (a trusted document) that §1.1 and §15 don't define; §15's trust is a pack's. "By default" and "an allowlist like GitHub's" leave what is rendered open, and §15 has no bullet for raw HTML though it lists every other untrusted input.
- Fix: define in §15 who marks a document trusted (the configuration), state the default list as the rule, and refer §2.3 to it.

### C-17. llms.txt: `font-family` "never a font's name"
- Severity: medium. Confidence: certain.
- Places: llms L292: "`font-family` (`body heading mono`, the host's fonts; never a font's name)". Spec §9.2, L1426: "a token (`body`, `heading`, `mono`) or a declared font"; L1463: "or a font the document declares or imports". llms L64–74 has no `fonts` key; spec L95 has.
- Fix: llms: "or a font the document declares under `md.fonts` or imports; never a font of the reader's device"; add `fonts` to its frontmatter table and its imports.

### C-18. llms.txt contradicts itself and the spec on an inline use's box
- Severity: medium. Confidence: certain.
- Places: llms L361: "Inline use … works when its body is one paragraph; it has no box." llms L385: "An inline use (`:badge[beta]`) of a definition fenced with params is one inline box with them." Spec L536: "is one inline box".
- Fix: delete "it has no box" at L361.

### C-19. llms.txt: "Local definitions win over imports"
- Severity: medium. Confidence: certain.
- Places: llms L411: "Local definitions win over imports, imports over `@compmd/core`." Spec §6.3, L412: "Two local names from levels 1 and 2 that are equal are F013"; L407: "Wildcard (`"*"`) imports and `@compmd/core`, at the same level"; L414: using a name both give "is F023".
- Fix: llms: "A local definition and a listed import of one name is F013. Both win over wildcard imports and `@compmd/core`; a name a wildcard import and core both give is F023 when used."

### C-20. llms.txt's two lists of types leave out valid types, and differ from each other
- Severity: medium. Confidence: certain.
- Places: llms L355: "`string`, `number`, `boolean`, `date`, `array`, `object`, `length`, `space`, `color`, `tracks`, `surface`, `border`, `radius`, `name`, an enum `a | b | c`, or `input<type>`". llms L487 (F037): the same plus `areas`, under "use one:". Spec §7.3, L553–555: also `json`, `shadow`, `angle`, `file`, `url`.
- Conflict: an agent told "F037 … use one:" reads `json`, `file` and `url` as not types.
- Fix: one list, the grammar's.

### C-21. llms.txt's context is five members of the spec's fifteen
- Severity: medium. Confidence: certain.
- Places: llms L382 (quoted in C-2); llms L383: "This is the only output a component has." Spec L626–643.
- Fix: with C-2.

### C-22. The versioning text still describes the way to 1.0
- Severity: medium. Confidence: likely.
- Places: spec L10: "**Version 1.1. Last changed 2026-12-14.**"; §1, L20: "each revision is a draft, `1.0-draft.N` … A revision is tagged `spec-v1.0-draft.N` in the repository, and a release `spec-v1.0` … An implementation states the version of the spec it implements, such as `1.0-draft.13`." Changelog L3: "Each entry is a revision of both, `1.0-draft.N` with its date (spec §1), tagged `spec-v1.0-draft.N`"; changelog L7 "### 1.1, 2026-12-14", L11 "### 1.0, 2026-12-13". Spec L448 and companion L22: a pack without `spec` "is written for `1.0`".
- Conflict: the spec is 1.1 and its own example of what an implementation states is a draft of 1.0; the changelog's header says every entry is a draft, and its two newest aren't. Nothing says how revisions on the way to 1.2 are named or tagged. Also, L20 says "a minor version only adds", and 1.1's one change takes a SHOULD away (changelog L9: "no longer says a library pack SHOULD take the library's version"); the entry argues it isn't breaking, which is a different claim from "only adds".
- Fix: write L20 generically (`MAJOR.MINOR-draft.N`, `spec-vMAJOR.MINOR`), give a released version as the example, and say in the changelog header that released versions are entries too. Say whether "only adds" covers relaxing a SHOULD.

---

## Low

### C-23. "every diagnostic code … has at least one case", and W133 has none
- Confidence: certain. Spec §13.2, L1875: "every diagnostic code and every section not in `excluded-sections.toml` has at least one case". `conformance/traceability-codes.csv` L73: "W133,left out,"the renderer's, tested by @compmd/render's own tests"". The spec allows no exclusion for codes as it does for sections. Fix: say that a code only a renderer finds is covered by the renderer's tests (as L1848 says of renderer MUSTs), or add a case.

### C-24. The recovery table has no row for F036, F037 and F039, and its rows for F009, F013 and F023 fit only some of their conditions
- Confidence: certain. §10.3, L1672–1700. F036's and F037's recovery is in the catalog (L1624 "the definition fence's param list is kept", L1625 "the declaration takes any value") and F039's in §7.9 (L838 "the function holding it isn't defined"). L1686 "F013 | The first declaration wins" says nothing for a keyword defined, a reserved word as a param name, or a signature declaring `class` (L1601). L1692's "The param is treated as absent" doesn't fit F009 for an import's `integrity` (L363), a function's header (L833) or a font declaration (L1551). L1685's "The component renders its fallback" doesn't fit F023 for two imports of one function namespace (L418). Fix: add rows.

### C-25. Catalog conditions narrower than the body's uses
- Confidence: certain.
  - W102, L1629 "Definition language not supported by this processor"; the body also uses it for a runtime the processor lacks (L461, L730) and for a processor of another output (L623).
  - W118, L1645: thrown or failed; §15 rule 5, L1936 also gives it to a component stopped for running too long.
  - F009, L1597: no mention of `integrity` on a range (L363), a `file`/`url` default or scheme (L584), a `name` param (L597), `display=contents` off a fence (L1451), `controls=(…)` (L1466).
  - F026, L1614: no mention of an unscoped `from` (L439), an `@compmd/` pack the host doesn't list (L438), a `$object` key in a plain record (L1242).
  - F037, L1625 "type isn't in the type grammar"; `input<file>` and `input<url>` are F037 (L584) though the grammar's `input = "input<" ( type / "enum" ) ">"` (L557) admits them.
  - W117, L1644: doesn't exempt `js`/`ts` as L461 does.

### C-26. "one primitive the processor implements, `box`"
- Confidence: certain. Spec §9, L1330: "It declares one primitive the processor implements, `box`". L1344: "also exports `if` and `each` …, `value` … and the input components …, which the processor implements too." L1346: "A processor targets a new output (PDF, terminal) by implementing `box` alone." Fix: "one layout primitive".

### C-27. "CompMD's own names are only …"
- Confidence: certain. Spec §9, L1339: "CompMD's own names are only for what no single CSS property does: `min`, `scroll`, `fill`, `sticky`, `show` and `hide`." §9.2 also has `shadow` (CSS's is `box-shadow`), `stretch-link`, `controls` and `zoom` (L1420, L1444–1446).

### C-28. "never left, right, top or bottom"
- Confidence: certain. Spec §9.4, L1560: "Every param says `start` and `end`, `inline` and `block`, never left, right, top or bottom". L1443: "`sticky` | `top`, `bottom`, `none`". L1513–1514: gradients take "top or bottom, and/or left or right". llms L300 and L294 the same.

### C-29. "Everything CompMD provides … is under the `md.` namespace"
- Confidence: certain. Spec §8.1, L877. §8.2, L971: "The extensions' namespaces, `cel`, `lists`, `math`, `strings`, `regex` and `sets`"; also `optional.of` (L959) and the global functions `size`, `string`, … The sentence's "other names are chosen by authors (params, `as` names and inputs)" also leaves out function names and import namespaces (§7.9). llms rule 7 (L15) repeats it.

### C-30. The variables list ends "Nothing else exists" and leaves some out
- Confidence: likely. Spec §8.2, L935: "…and inside `each` the `as` name and `md.loop`. Nothing else exists". Missing: `md.slots.<name>` (L541, L875), and a template slot's `as` name and `md.loop` (L702). L935 also gives `md.input` to every expression, while L1307 says "not in `compmd` definition bodies" and L464 lists a fence's scope without it.

### C-31. "Components have no other outputs in version 1"
- Confidence: likely. Spec §7.4, L673. L667: `host` holds "an API to the host's data, events to the host"; `open`, `expand`, `frame`, `fail` and `busy` are calls out too. llms L383 repeats it. Fix: "no other way to change the document".

### C-32. A permissive sandbox "keeps rules 3 to 5" and gets `host`
- Confidence: likely. Spec §15, L1934 rule 3: "no cookies, storage, credentials, host APIs, file system". L1938: "keeps rules 3 to 5 and adds to rules 1 and 2 only what the configuration lists for its pack: `host`". L667 calls `host` "an API to the host's data". Fix: rule 3: "host APIs other than `host`".

### C-33. Degradation rules 2, 4 and 5
- Confidence: certain. Spec §14, L1882: "Every CompMD construct is one line, so a plain renderer shows at most one literal line per construct, never a block of code". L1885: "Definitions show as syntax-highlighted code"; continuation lines (§5.2) make an opener several lines. L1884: "Leaf and inline components carry readable fallback text", while a leaf's is a SHOULD (L262, W101). llms L3 repeats "Every construct is one line".

### C-34. `normal` and `none`: token or CSS keyword
- Confidence: certain. Spec §9.2, L1429: "a token (`tight`, `normal`, `loose`)"; L1430 the same. §9.4, L1533–1534 list only `tight`, `loose`, `wide` as tokens; L1536: "`normal` … are CSS's keywords". L1504: "No token is a CSS keyword of the same param", while `none` is listed as a token of `border` and `background` (L1417, L1422) and is CSS's keyword for both.

### C-35. The lists of params that take no breakpoint differ
- Confidence: certain. Spec §9.3, L1482: "`grid-area`, `scroll`, `fill`, `stretch-link`, `controls`, `zoom`, `show` and `hide` take no breakpoint." §9.2's table marks "no breakpoint" on `object-fit`, `object-position`, `stretch-link`, `controls`, `zoom` (L1438–1446) and not on `grid-area`, `scroll`, `fill`, `show`, `hide`. `display=contents` takes none either (L1451, with F009, not F008). llms L458 lists five.

### C-36. Vue in the derivation rule
- Confidence: certain. Spec §7.1, L512: "Vue `defineProps`/`defineSlots`". L462: "Version 1 has bindings for plain JavaScript, React and Svelte 5; others (Vue) come in minor versions."

### C-37. References that point the wrong way
- Confidence: certain, each editorial.
  - Spec L669: "as a component not drawn yet does (below)": that bullet is above, L664.
  - Spec L1466: "an image box (below)": defined above, L1455.
  - Spec L1965: "(section 7.4, *The sandbox*)": *The sandbox* is a part of §15.
  - Spec L865 and L935: "(section 8.2)" for `md.tzdb`, the second inside §8.2; the text meant is *Pure expressions*.
  - Companion L156: "as a host resolves the import (spec §6.4)": the rule is §6.1's (spec L376), which companion L39 cites.
  - Companion L110: "processed as a processor validates it (spec §7.3)": validation is §5.3 and §11.
  - Spec L436: "Its `integrity` is the hash …" follows "`package.json` is the registry manifest"; `package.json` has no integrity, the registry's metadata has (companion L16, L41).

### C-38. Terms with two senses, or two terms for one thing
- Confidence: likely.
  - **Processor.** §1.1 L35: "Any tool that parses CompMD: a renderer, a linter, a formatter." §13.1 L1834: "A conforming processor implements stages 1 to 4b". Most MUSTs on "a processor" are a renderer's (L654, L1922). §12.3 then speaks of "a renderer" as another party ("A renderer asks its host", L1807).
  - **Host.** No entry in §1.1 (the companion defines it, L10). In the spec it is the application (L110), a programming language ("Host language", L40), the context's `host` (L642) and the `host:` scheme (L1203). "host component" (L704, L1618, L1628) can be read as a host-language component or as a "component the host implements" (L503).
  - **Built-in.** Spec L32: "A component defined by this spec". Companion L75: "a pack a processor builds in".
  - **Pack.** Spec L45: "exports components". L326: "exports components, fonts or functions".
  - **Invocation / use / call** name one thing (L30, L281, L1450).
  - **Layout param** (L1478, L1457) is never defined; §9.2 defines only "common params".
  - **`compmd/1`** (L123, L1846) is never introduced.
  - A document's root is "the document's project folder" (L1199), "its folder" (L1555) and "the processed document's root folder" (L1807).

### C-39. TOML frontmatter isn't carried through
- Confidence: certain. Spec L71 and L108 allow TOML. L1747: "It reads the frontmatter as YAML". L1754: "the frontmatter is mdast's `yaml` node". L1794: "the `yaml` node are left out". Only L1789 has "or the `toml` node". L1794 also doesn't say function fences are left out (L853 does). llms L62 and L483 know only YAML.

### C-40. Two conformance statements that don't hold as written
- Confidence: likely.
  - L1832: "A conforming document is one a processor in strict mode reports no F diagnostic for." F026, F028, F034 and F038 depend on the processor's configuration and limits, and F002 on its ambient packs, so the same document conforms for one processor and not another.
  - L1875: "Every MUST in this spec belongs to exactly one class or feature". The classes are parser and processor (L1833–1834) and the features L1840–1844; a renderer's MUSTs (L1848, L654, L1922) belong to none of them.

### C-41. Stage statements against the body
- Confidence: likely.
  - L1749: "Stages 1–3 depend only on the document and its imports." F028 is a stage-3 code (L1742) and depends on the configuration and the reader's answer (L1274).
  - L1750: "All input and output happens in 2 and 4a." A `file` param's file, fonts and images are got when rendering (L584 "rendering gets it", L669).

### C-42. Conformance case names that imply rules the spec doesn't state
- Confidence: unsure (the cases weren't read).
  - `expand/input-without-default-F010`: L1307 says "Every input MUST have a default" and names no code; F010 is "Required param missing | the opener or leaf" (L1598).
  - `expand/no-default-slot-F006`: no rule says what content before the first slot line is when `slots` doesn't list `default`; F006 is "Undeclared slot name | the slot line" (L1594).
  - `resolve/host-language-unsupported-W102` and `resolve/runtime-not-run-W102` are under `resolve/`; the stage table gives W102 to stage 3 (L1742).

### C-43. llms.txt, smaller points
- Confidence: certain.
  - L90: "Containers nest to any depth"; spec L247 "up to the depth every processor renders", F038 (L1123).
  - L447–509: the list has no F038, F039, W122, W123, W127, W128, W129, W133, W134 (W124, W125, W130, W131, W132 are named elsewhere in the file).
  - L385: "the renderer's `packFile`" is not in the spec.
  - L62: frontmatter is "YAML between `---` lines" only.
  - L291: `background` without gradients (spec L1422).

### C-44. Companion, smaller points
- Confidence: likely.
  - L64: "its configuration's `imports`": a configuration key no text defines.
  - L50: "Without a registry in its configuration, an import of a pack the host doesn't have is F026." Spec L434 names the npm registry, "or an npm-compatible registry the processor is configured with"; L442: "By default, any pack in the registry". Whether npm is a default registry is open.
  - L31: "A host reads only `package.json`, the pack's documents and the files they import"; spec L435 (`@scope/pack/file` data), L1555 (fonts) and L1807 (images) have it read more.

### C-45. Editorial
- Confidence: certain.
  - L1054: "`index` (0-based, …), number (1-based, for display)": `number` isn't marked as code. L951: "`md.loop` fields … are `int`", while `first` and `last` are presumably booleans.
  - L547 lists a signature's keys without `headings`, `print` and `renders` (L594–596).
  - L301: "the declared type: `number`, `boolean` (`true`/`false`), `string`, or an enum member" predates `date`, `length`, `file`, …
  - L645: `SlotItem`'s `component.params` is required; L657: a pending use "has its name, no params".
  - L800: "isn't a definition (no `component=`)" doesn't except `function=` fences.
  - L811: an example's param list "takes `render`, the common params, `class` and `id`"; L303 gives every component `lang` and `dir` too.
  - L425: ambient packs are imported "implicitly, like `@compmd/core`, at the lowest priority"; core is at level 3, ambient packs at level 4 (L407–408).
  - L191 counts "bytes literals (… `b"…"`)" in an expression's end; L971 excludes `bytes` from the profile.
  - L165 and L168: a container opener needs white space before `{` (`1*WSP param-list`), a leaf doesn't (`*WSP param-list`); nothing says the difference is meant.
  - L536: an inline use whose body "isn't a single paragraph renders the fallback", with no code, though L273 says a fallback comes with "the matching diagnostic".

### C-46. F028 while the reader hasn't answered
- Confidence: unsure. L1274: "Until the reader allows the origin, it is disallowed (F028)". For a `file` param and an image in the same state there is "no warning" (L669; L1660 "Never for an origin the reader hasn't allowed"). An F error for a question still open fails strict mode; if strict mode is never run with a reader, say so.

---

## Diagnostic code inventory

No number is used twice; every code used in the body is in the catalog (§10.2, L1589–1661); every catalog code is used by a rule in the body except F003, F004 and F005, which §4.1 (L232) leaves to §10. Severity: "`error` for F codes and `warning` for W codes" (L1730); no place calls an F code a warning or the reverse. There are no I or other prefixes. "Stage" is §11's table (L1740–1745); "—" means the code is in no row. "Recovery" is §10.3's table. "Case" is `conformance/traceability-codes.csv`.

| Code | Sev. | Catalog | Used in the body (lines) | Stage | Recovery row | Case |
| --- | --- | --- | --- | --- | --- | --- |
| F001 | error | L1589 | 114 | 1 | yes | yes |
| F002 | error | L1590 | 201, 425, 440, 503, 1346 | 2 | yes | yes |
| F003 | error | L1591 | (232, by reference) | 1 | yes | yes |
| F004 | error | L1592 | (232) | 1 | yes | yes |
| F005 | error | L1593 | (232) | 1 | yes | yes |
| F006 | error | L1594 | 254 | 3 | yes | yes |
| F007 | error | L1595 | 254 | 1 | yes | yes |
| F008 | error | L1596 | 322, 811, 1454, 1482, 1559 | 3 | yes | yes |
| F009 | error | L1597 | 301, 322, 363, 584, 596, 597, 783, 833, 836, 844, 849, 1451, 1466, 1505, 1523, 1551, 1552, 1554, 1559 | 2, 3 | yes (params only) | yes |
| F010 | error | L1598 | 322 | 3 | yes | yes |
| F011 | error | L1599 | 197, 198, 592 | 1, 3 | yes | yes |
| F012 | error | L1600 | 318 | 1 | yes | yes |
| F013 | error | L1601 | 202, 303, 304, 412, 417, 419, 425, 787, 836, 844, 877, 1550, 1551 | 2 | yes (duplicates only) | yes |
| F014 | error | L1602 | 116, 540, 910 | 3 | yes | yes |
| F015 | error | L1603 | 255 | 1 | yes | yes |
| F016 | error | L1604 | 212, 375 | 1 | yes | yes |
| F017 | error | L1605 | 302, 303, 778 | 1, 3 | yes | yes |
| F018 | error | L1606 | 593 | 3 | yes | yes |
| F019 | error | L1607 | 598 | 2 | yes | yes |
| F020 | error | L1608 | 422 | 2 | yes | yes |
| F021 | error | L1609 | 417, 418, 421 | 2 | yes | yes |
| F022 | error | L1610 | 398, 436 | 2 | yes | yes |
| F023 | error | L1611 | 414–418 | 2, 3 | yes (components only) | yes |
| F024 | error | L1612 | 835, 851, 901, 903, 958, 960, 967, 1003, 1010, 1012, 1014, 1176, 1243, 1247 | 3, 4b | yes (three rows, C-3) | yes |
| F025 | error | L1613 | 1066 | 4b | yes | yes |
| F026 | error | L1614 | 437–443, 448, 1174, 1199, 1213, 1215, 1242, 1276–1279, 1551 | 2, 4a | yes | yes |
| F027 | error | L1615 | 1173, 1174, 1176, 1279 | 4a | yes | yes |
| F028 | error | L1616 | 1265, 1273, 1274 | 3 | yes | yes |
| F029 | error | L1617 | 511 | 2 | yes | yes |
| F030 | error | L1618 | 1321 | 3 | yes | yes |
| F031 | error | L1619 | 1261, 1262, 1265, 1933 | 3 | yes | yes |
| F032 | error | L1620 | 233 | 1 | yes | yes |
| F033 | error | L1621 | 106, 108 | 1 | yes | yes |
| F034 | error | L1622 | 1121, 1122 | 4b | yes | yes |
| F035 | error | L1623 | 376, 444; companion 41 | 2 | yes | yes |
| F036 | error | L1624 | 464 | 2 | no (in the catalog) | yes |
| F037 | error | L1625 | 584, 588 | — | no (in the catalog) | yes |
| F038 | error | L1626 | 1123 | 1, 4b | yes | yes |
| F039 | error | L1627 | 838 | — | no (in §7.9) | yes |
| W101 | warning | L1628 | 262, 781, 784, 785 | 1, 3 | n/a | yes |
| W102 | warning | L1629 | 461, 462, 623, 730 | 3 | n/a | yes |
| W103 | warning | L1630 | 1066 | 3 | n/a | yes |
| W104 | warning | L1631 | 513, 1841 | 2 | n/a | yes |
| W105 | warning | L1632 | 512 | 2 | n/a | yes |
| W106 | warning | L1633 | 911 | 1 | n/a | yes |
| W107 | warning | L1634 | 210 | 1 | n/a | yes |
| W108 | warning | L1635 | 207, 221, 1904 | 1 | n/a | yes |
| W109 | warning | L1636 | 904 | 4b | n/a | yes |
| W110 | warning | L1637 | 115, 448; companion 22 | 1, 2 | n/a | yes |
| W111 | warning | L1638 | 116, 140 | 1 | n/a | yes |
| W112 | warning | L1639 | 420 | 2 | n/a | yes |
| W113 | warning | L1640 | 425, 430, 1215 | 2, 4a, 5 | n/a | yes |
| W114 | warning | L1641 | 1489 | 4b | n/a | yes |
| W115 | warning | L1642 | 110 | 1 | n/a | yes |
| W116 | warning | L1643 | 208 | 1 | n/a | yes |
| W117 | warning | L1644 | 461 | 2 | n/a | yes |
| W118 | warning | L1645 | 662, 665, 666, 1840, 1875, 1936 | 5 | n/a | yes |
| W119 | warning | L1646 | 1473, 1482 | 4b | n/a | yes |
| W120 | warning | L1647 | 1451 | 3 | n/a | yes |
| W121 | warning | L1648 | 430, 444, 447, 448, 739, 747; companion 29, 63, 64 | 2, 5 | n/a | yes |
| W122 | warning | L1649 | 595 | — | n/a | yes |
| W123 | warning | L1650 | 815 | — | n/a | yes |
| W124 | warning | L1651 | 1465 | — | n/a | yes |
| W125 | warning | L1652 | 1456 | — | n/a | yes |
| W126 | warning | L1653 | 1464, 1525 | — | n/a | yes |
| W127 | warning | L1654 | 585, 599, 600 | — | n/a | yes |
| W128 | warning | L1655 | 1247 | — | n/a | yes |
| W129 | warning | L1656 | 600 | — | n/a | yes |
| W130 | warning | L1657 | 1466, 1799 | — | n/a | yes |
| W131 | warning | L1658 | 1467 | — | n/a | yes |
| W132 | warning | L1659 | 837, 971 | — | n/a | yes |
| W133 | warning | L1660 | 669 | — | n/a | no ("left out", C-23) |
| W134 | warning | L1661 | 584 | — | n/a | yes |

llms.txt names F001–F037, W101–W121 and W126 in its list (L451–509), and W124, W125, W130, W131, W132 in its text; where it gives a code's meaning, it agrees with the catalog.

---

## Checked and found consistent

- **Cross-references.** Every "section N.N" in the spec points at a section that exists and is about the thing named, but for those in C-37. The links of §1.1 match their headings' anchors. "§15, rule 4" (L670, L1945) is rule 4 of *The sandbox*. The spec's two references to the companion's sections (L443 "section 4", L447 "section 5") and L600's "section 2" are right. No reference to the removed §17 is left. `conformance/compmd-tree.schema.json`, `conformance/traceability.comp.md`, `conformance/excluded-sections.toml`, `spec/examples/complete/release.comp.md` and `spec/schemas/index-v1/` exist.
- **Excluded sections.** `excluded-sections.toml` lists 3.3, 4, 8, 9.5 and 13; each fits its reason as §13.2 (L1872) defines it, and `traceability-sections.csv` has no other section without cases.
- **Syntax table against grammar.** §3's "five block-level line forms and one inline form" (L147) matches its table and §3.1. The 3-space indent is the same at L25, L164, L206 and llms L91.
- **Examples against the grammar and the rules.** §2.1, §4.1, §5.2, §6, §7 (all), §8.1–8.7, §9 and §16: every component line parses by §3.1, every value kind ends where §3.1's table says, every expression uses only profile functions, `each`'s `join` shapes fit, the definition fences' params are common or `box` params. Exceptions: C-5 and C-12.
- **Nearest box.** §1.1 (L43), §9.2 (L1468), §9.3 (L1480) and §9.5 say the same list of what counts and what doesn't.
- **`box`'s params.** The §9 table (L1334), the signature (L1358–1370) and llms (L280, L285) agree; `row`'s `flex-wrap` default (`wrap`) agrees between L1336 and L1378.
- **Breakpoints.** `sm` 480, `md` 768, `lg` 1024 at L31, L1478, llms L126.
- **Limits.** 100,000 nodes and 1,000,000 iterations (L1121–1122, L1622), depth 100 (L1123, L1626), 100,000 steps (L1012), 25 MB (L669), 200 KB pictures (companion L26, L27, L150).
- **Resolution levels.** §6.3's four levels and its F013/F023/W112 rules agree with the catalog and with fonts (L417) and code renderers (L416).
- **Trust levels.** §1.1's entries (sandbox, strict, permissive, trust level, trusted), §15's table, §6.4 (L438, L442, L446), §7.1 (L503), §7.4 (L667) and the companion (L46, L65, L152) agree on strict by default, the configuration alone raising a level, and a registry pack never trusted.
- **Who fetches packs.** Spec L443, L1968 and companion §4 agree (the processor by default; the browser only by configuration; SHOULD tell readers; no credentials).
- **Remote data.** `https://` only and a literal scheme and host: L1157, L1265, L1271, L1619, L1842, llms L246.
- **Interpolation.** The path form, where it is recognized and what it writes agree between §8.1, §12.2 (`urlParts`, `altParts`), §8.6 (*Values in `from`*) and llms; W106/F014 agree with the catalog.
- **Host languages and runtimes.** `js`, `ts`, `jsx`, `tsx`, `svelte` and `react@19`, `preact@10`, `svelte@5` at L40, L454–459, L715–719, L730, L1840.
- **Functions.** Names in lower camel case (L836) hold for every `md.` function and example; the namespace rule (L844) agrees with the examples (`qr`, `qrCode`) and the companion (L126).
- **Changelog against the text** (entries 1.0-draft.30 to 1.1): `frame`, `expand`, `expanded`, `open(param, how)`, `size: null`, the permissive network's patterns, `compmd.spec` with F026/W110/W121, record keys deferred, §13.2's `sections` and `excluded-sections.toml`, the reference renderers, the extensions' edges and the library pack's version are all in the spec or the companion as the entries say (the one leftover is C-10). There is no `### Unreleased` section at present.
- **Companion against the spec.** `compmd` field forms, the default `index.comp.md`, `@compmd/*` reserved, built modules as one file with W121, size cap with F026, `single` libraries with W121, the entry's `signature` "as the parse tree writes it" (spec §12.1): no conflict but C-9, C-10, C-37 and C-44.
