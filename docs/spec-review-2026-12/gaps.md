# CompMD spec v1.1: gap analysis

Reviewed: `spec/compmd-spec-v1.md` (all 2029 lines), `spec/compmd-registry-v1.md` (all 159 lines), and the listing of `conformance/` with a handful of cases read. The implementation was not read. Line numbers are those of `compmd-spec-v1.md` unless a finding says "registry".

Reading stance: a second implementer with the text alone. A finding is a place where two careful implementers could ship different behaviour, or where a behaviour is settled only by a conformance case.

Severity: **high** = diverges on documents people actually write, or leaves a security-relevant behaviour open; **medium** = diverges on edge cases; **low** = clarity.

Counts: 17 high, 27 medium, 6 low (50 findings).

---

## A. Base syntax and frontmatter

### G-1. Frontmatter detection and delimiters are not specified
- Severity: **high**. Confidence: certain.
- Where: §2.1 line 71, "Frontmatter is a block at the start of the document: YAML delimited by `---` lines, or TOML delimited by `+++` lines." Nothing else found: searched "first line", "start of the document", "delimited by", "unclosed", "not a mapping", "isn't a mapping".
- Open points: must the opening `---` be line 1 exactly (after the BOM)? May it have trailing spaces? Is YAML's `...` a closer? What if no closing line exists? What if the YAML is a scalar or a list, not a mapping? What if `md` is present but is not a mapping (`md: true`)? Is an empty block (`---` / `---`) frontmatter?
- Example: a document that opens with a thematic break:
  ```
  ---

  Intro paragraph.

  ---
  ```
  Reading A: lines 1 to 5 are frontmatter; its YAML is the scalar "Intro paragraph."; that is not a mapping, so F033, and by §10.3 "No CompMD parsing" for the whole file. Reading B: frontmatter needs a mapping, so this is two thematic breaks and a paragraph, and the file is processed as CompMD. Second example: `md: true` in a `.md` file kept for another tool: A says CompMD document by "its frontmatter has an `md` key" (line 67) and then fails; B says W111 or ignore.
- Proposed rule: frontmatter is recognised only when line 1 (after an optional BOM) is exactly `---` or `+++` plus optional trailing spaces/tabs, and a later line is the same delimiter (for YAML, not `...`); with no closing line there is no frontmatter and the text is body. The block must parse to a mapping (an empty block is the empty mapping); a non-mapping is F033. `md` that is not a mapping is F033 at the key. State whether an `md` key of a non-mapping type makes a `.md` file CompMD.

### G-2. `md` key values that are malformed have no diagnostic code
- Severity: **high**. Confidence: certain.
- Where: §2.1 table lines 90-101; §6.1 lines 359-370; §6.2; §8.6 table 1155-1162; §8.7 line 1307; §10.2. Searched the catalog for each: F033 covers only YAML/TOML syntax, tags, anchors, duplicates and size; W111 covers unknown keys only.
- Triggers with no code in the text: `md.version` of a form that isn't a version (`"1.x"`, `"1.1.0"`, `0`, `true`, the float `1.1`); `md.lang` not a BCP 47 tag; `md.tz` not an IANA name or one the tzdb lacks; `md.dir` other than the three words; `md.import` not a list, an entry without `from`, an entry with none of `names`/`fonts`/`functions` (line 364 says it "has at least one"), `names: []`; `md.export` naming a component the document neither defines nor imports; `export.version` not semver; `md.data` entry without `as`, two entries with one `as`, an `as` that isn't a name, a `cache` that isn't a duration, `cache` or `fallback` on a local source, a multi-character `delimiter`; an input's default of the wrong type; an unknown key inside an import, export, data or font entry (W111 says "a key under `md`", line 116: one level or any depth?).
- Evidence that the text is short here: `conformance/expand/input-without-default-F010` expects F010 at the input's name for an input without a default, yet §8.7 line 1307 gives no code and the catalog's F010 is "Required param missing", reported at "the opener or leaf" (line 1598).
- Example: `md: { tz: "Europe/Berln" }`. A: F009 and the processor's zone; B: W111; C: F024 at the first `md.today()`; D: silent fallback to UTC. Dates then differ by a day between processors.
- Proposed rule: one table in §2.1 giving, for every key under `md` and every sub-key, the type, the code for a wrong type or value (F009 at the value is the natural choice), the code for a missing required sub-key (F010 at the entry), the code for a duplicate `as` (F013), and the recovery (key ignored, default used). Add inputs to F010's catalog row.

### G-3. `md.version` as a YAML number is ambiguous
- Severity: medium. Confidence: likely.
- Where: line 92 "`1`, or a string with a minor version (`"1.1"`)"; line 106 "Write minor versions ... as strings: `1.10` is the number 1.1."
- Example: `version: 1.1` (a float). A: accepted as version 1.1; B: rejected, since a minor version must be a string. And `version: 1.10`: A reads 1.1 silently, B rejects. `version: "1"` (a string with no minor), `version: 1.0`.
- Proposed rule: `md.version` is the integer `1` or a string matching `1` or `1.N`; a float is F009 at the value, with a fix that quotes it; the document is then processed as version 1.

### G-4. Display math `$$…$$` has no rule
- Severity: **high**. Confidence: certain.
- Where: line 128 "`$…$` inline, `$$…$$` and ```` ```math ```` fences for display"; lines 131-136 give the rule for single `$` only. Searched every "math" in the spec (lines 64-138, 796, 1908): nothing on `$$`.
- Open points: is `$$…$$` a block (flow) construct, an inline one, or both? May it be written on one line (`$$x$$`), inside a paragraph (`so $$x$$ holds`), span blank lines, sit in a list item or a table cell? What closes it, and what happens when nothing does? Does a `$$` block interrupt a paragraph? Is `\$` an escape inside it? `conformance/base-syntax/math-display` pins only the three-line form.
- Example: `The result is $$E=mc^2$$ as shown.` Pandoc: inline-level display math. micromark's math extension: `$$` run opens inline math, node `inlineMath`. GitHub: display math. Three trees.
- Proposed rule: state the grammar: a math block is a line of `$$` (indent up to 3), content lines, a closing `$$` line, with fenced-code-like rules (can interrupt a paragraph, unclosed runs to the end of its container); `$$…$$` within a line is `inlineMath` with `display: true` (or text, but say which).

### G-5. Interpolation and inline components inside math are not addressed
- Severity: **high**. Confidence: certain.
- Where: §3.2 rule 3, line 208: components are never recognised "inside code spans, fenced or indented code blocks, HTML blocks, or link destinations"; §8.1 line 885: "Never in code spans or code blocks". Math is in neither list; searched "math" in §3 and §8.1: no hit.
- Example: `$\frac{{a}}{b}$` or `$e^{{x}}$`, ordinary TeX. A (math is opaque, like a code span): the math `\frac{{a}}{b}`. B (the lists are exhaustive): `{{a}}` is an interpolation of an unknown path, F014, and strict mode fails a document that only writes TeX. `$x^{{n+1}}$` gives W106 under B. Same question for `$$` blocks and for `:name[…]` after a space inside math.
- Proposed rule: add "math (`$…$`, `$$…$$`)" to both lists; math content is opaque to CompMD. Say how a computed formula is written instead (a leaf with an expression param).

### G-6. Alerts, footnotes and "GFM as GitHub renders it" have no normative definition
- Severity: **high**. Confidence: certain.
- Where: line 64 "GFM as GitHub renders it"; line 126 "GFM: tables, task lists, strikethrough, autolinks, footnotes"; line 127 alerts, one table row.
- Open points: footnotes are not in the GFM spec (0.29-gfm); their syntax (label characters, multi-paragraph definitions, a definition inside a container or a list, an unused definition, a reference with no definition) exists only as cmark-gfm's and micromark's behaviour, which differ. Alerts: `conformance/base-syntax/alert` pins that `[!note]` in lower case is an alert and that `> [!TIP] on the same line` is not; neither is in the text. Unknown tags (`[!FOO]`), an alert in a list item, an alert as a nested quote, an empty alert, trailing spaces after the tag, are not settled. Strikethrough: one tilde or two (GitHub takes both; the GFM spec text says two)? Autolinks: which version of the extended autolink rules?
- Example: `> [!NOTE]  ` followed by nothing; or `- > [!TIP]` in a list; or `~one~`.
- Proposed rule: name the references exactly (GFM spec 0.29-gfm for tables, task lists, strikethrough with one or two tildes, autolinks; for footnotes and alerts write the grammar in the spec, since no spec exists to cite), and move the case-pinned alert rules into the text.

### G-7. Wiki links: one table row and one bullet for a whole syntax
- Severity: medium. Confidence: certain.
- Where: lines 129, 140.
- Open points: `[[a|b|c]]` (label `b|c`?), `[[ ]]` and `[[]]`, `[[Page#heading]]`, brackets or a line break inside, backslash escapes, whether the label is parsed as inline Markdown or is plain text, a wiki link inside link text, precedence against `[[x]](url)` and against a code span, leading and trailing spaces in target and label.
- Example: `[[Home|*start* here]]`. A: label is the text `*start* here`; B: label has emphasis.
- Proposed rule: a small ABNF: target is any text without `[`, `]`, `|` or a line break, trimmed; the label is everything after the first `|`, plain text; an empty target is literal text; a wiki link binds like a code span, before links.

### G-8. Raw HTML: the allowlist is "like GitHub's", and "a document its user doesn't trust" is undefined
- Severity: **high** (security-relevant). Confidence: certain.
- Where: line 143: "by default it sanitizes it with an allowlist like GitHub's (`details`, `summary`, `sub`, `sup`, `kbd`, `br`, `img` with `src` and `alt`, `a` with `href`; no scripts, styles or event attributes) or shows it as text."
- Open points: is the list in parentheses exhaustive or a sample (GitHub's real list has dozens more: `div`, `span`, `table`, `picture`, `source`, headings, `align`, `width`…; this spec's own first lines are a `<picture>` block)? Are `class`, `id`, `title`, `width`, `height`, `open`, `name`, `target`, `rel` kept? What happens to a disallowed element: dropped with its content, unwrapped, or escaped? Is `img src` subject to the origin question (line 1964 says yes, good) and `srcset`? What makes a document "trusted", and who says so? "or shows it as text" is a second permitted behaviour, so the same document shows a `<details>` on one processor and its source on another.
- Example: `<div align="center"><img src="logo.png" width="120"></div>`: A drops the `div` and keeps the image without `width`; B keeps all; C shows the source text.
- Proposed rule: a normative, closed allowlist of elements and attributes per element, the treatment of everything else (unwrap the element, keep its text; drop `script`/`style`/`iframe` with content), URL attributes checked by §15's scheme rule; "trusted" defined as a processor configuration setting that a document can never set, default untrusted.

### G-9. Line endings, tabs and columns
- Severity: medium. Confidence: likely.
- Where: line 25 "'Line' means a source line after CommonMark tab expansion"; line 1729 "columns count Unicode code points". Searched "CRLF", "line ending": only CSV (line 1170).
- Open points: CommonMark does not expand tabs in the text, only treats them as stops for block structure, so "after tab expansion" is undefined for columns. Is a tab one column or up to four? Is a leading BOM a column on line 1? Does a lone CR end a line (CommonMark: yes)? Are frontmatter lines counted in body line numbers (presumably yes)? Are offsets (line 1816) counted with CRLF as one or two?
- Example: a tab-indented `::: card {titel=x}` inside a list item: F008's column is 2+… or 5+…
- Proposed rule: positions are in the source as written: line endings are LF, CRLF or CR, each one line break; a tab is one column; a BOM is not counted; offsets count code points of the source including both characters of CRLF.

### G-10. "White space" and "punctuation" are not defined for inline recognition and param lists
- Severity: medium. Confidence: likely.
- Where: line 209 "preceded by white space or by punctuation other than `:` and `\`"; line 183 "any Unicode character except white space"; `WSP` in the ABNF (lines 163-173) is undefined in line 24's notation list.
- Example: `—:badge[new]` (em dash), `（:badge[new]）` (fullwidth parenthesis), `€:x[y]` (a symbol; CommonMark 0.31 counts symbols as punctuation), a no-break space before `:`; `{title=a b}` with a no-break space between params. ASCII reading and Unicode reading differ on each.
- Proposed rule: "white space" is CommonMark's Unicode whitespace and "punctuation" its Unicode punctuation (0.31: P and S categories) for rule 4; in the grammar `WSP` is space or tab only, and a bare value ends at Unicode whitespace.

---

## B. Component syntax

### G-11. `:::card`: malformed in §3.2, reformatted in §3.3
- Severity: medium. Confidence: certain.
- Where: line 212 "such as `:::card` or `:: /card`, is a **malformed component line**. Processors MUST report F016"; line 220 "`:::card   {title="A"   tone=warn}` becomes `::: card {title="A" tone=warn}`". The grammar (line 165) needs `1*WSP`. `conformance/lines/no-space-after-colons-F016` sides with §3.2.
- Two readings: a formatter (and so a parser) accepts `:::card` as an opener, or it is F016 and plain text.
- Proposed rule: fix the §3.3 example (`:::   card   {…}`), or say a formatter repairs F016 lines.

### G-12. Grammar asymmetries between forms that the prose doesn't mention
- Severity: medium. Confidence: likely.
- Where: lines 165-170. Container opener: `name [ 1*WSP param-list ]` (a space is required before `{`). Leaf: `name [ fallback ] [ *WSP param-list ]` (no space needed). Closer: `"/" name` and nothing else. Slot: `"#" name` and nothing else.
- Open points: is `::: card{title="A"}` F016 (grammar) while `:: chart{src=x}` is fine? A container opener can't take a fallback (`::: card[Setup]`), so F016? Text after a closer or slot name (`::: /card <!-- end -->`, `:: #footer {.wide}`): F016, and then by recovery "the line is plain text" the container stays open and F004 follows at the end of the file. Is that F004 a cascade (principle 3, line 1669) to suppress, or reported?
- Example: `::: /card  # end of card`. A: F016 + the card auto-closed at end of file with F004; B: F016 only; C: closer accepted, trailing text ignored.
- Proposed rule: allow `*WSP` before `{` on openers as on leaves (or say why not, in §3.2); a closer or slot line with trailing text is F016 *and* still closes or starts the slot (principle 1: the name is readable), so no F004 follows.

### G-13. Inline component against links, emphasis, autolinks and line breaks
- Severity: **high**. Confidence: likely.
- Where: §3.2 rules 3, 4, 9 (lines 208-214); §4.4 (lines 266-269); line 156 "Ends at the closing `]` or `}`". Searched "link text" (only line 214, about code spans), "autolink" (only line 126), "line break", "soft break": nothing on these.
- Open points:
  1. `:name[text](url)`: a component followed by the text `(url)`, or the text `:name` and a link? A plain renderer shows a link.
  2. `:name[text][ref]` and `:name[ref]` when `[ref]: url` is defined.
  3. An inline component inside link text: `[see :badge[new]](url)`; inside an image's alt; inside a wiki link's label.
  4. Precedence against emphasis: `*:a[b*]{x=1}`; interpolation has a stated rule (line 884, "like a code span"), inline components have none.
  5. A fallback or a param list that crosses a soft line break in a wrapped paragraph: allowed? §5 line 285 says params "never span lines", so `:badge[beta]{tone=info\nsize=s}`: F011, or not a component?
  6. A `[` that never closes: text, with or without a diagnostic?
  7. A GFM extended autolink that holds `/:id[0]`: `https://example.com/users/:id[0]` (`:` preceded by `/`, punctuation). Rule 3 excludes "link destinations", and a bare autolink is not written as one.
- Example: `Read :doc[the guide](guide.md) first.` A: component `doc`, fallback "the guide", then literal `(guide.md)` and F002; B: a link.
- Proposed rule: an inline component is recognised with the precedence of a code span (as interpolation), so it wins over links and emphasis; its fallback and param list are on one line (a line break before the closing `]` or `}` makes the `:` literal text, and W107-like warning); an unclosed `[` is text; not recognised inside autolinks (literal or angle); recognised inside link text and not in image alt (or say otherwise).

### G-14. Which invocation forms a component may be used in
- Severity: medium. Confidence: certain.
- Where: §4 (lines 227-269), §7.2 lines 534-536, F018 (line 593). Searched "inline invocation", "as a leaf", "as a container".
- Open points: any component can apparently be written in all three forms. Is `:chart[x]{…}` inline for a host-language component valid, and what is its `target` (an inline element? §9.2 line 1449 gives a box only to "every component invocation that is a block")? Is `:: card[x]` valid for a component with slots (yes, empty slots?), and is its fallback then shown where? Are `:if[…]{when=…}`, `:each[…]`, `:: value[x] {of=…}`, `:box[…]` valid? What do required slots mean (none exist)? An inline `compmd` invocation whose body "isn't a single paragraph renders the fallback" (line 536): with which diagnostic?
- Example: `:: value[42] {of=(string(n))}` on its own line. A: a block holding the text; B: F-something; C: a paragraph.
- Proposed rule: state per kind: `compmd` component: container, leaf (body with empty slots) and inline (single-paragraph body, else fallback with a named warning); host-language: all three, inline `target` is an inline-block box; `if`/`each`: container only (else F018-like error); `value`: inline or leaf, a leaf being a paragraph.

### G-15. Default-slot content for a component that declares no `default` slot
- Severity: **high**. Confidence: certain.
- Where: line 254 "A slot name MUST be declared by the component's signature (F006)"; F006's catalog row (line 1594) "Undeclared slot name … the slot line"; F018 (line 1606) only for "declares no slots". Searched every "default slot": the case is not in the text.
- `conformance/expand/no-default-slot-F006` pins it: content before the first slot line of a component with `slots: [head]` is F006 at the first content line. The text gives neither the code, the position, nor the recovery (F006's recovery, line 1690, "joins the default slot", can't apply when there is no default slot).
- Related, also open: is a body of blank lines only "content"? Is a slot line directly followed by the closer "given" (`md.slots.footer` true or false, line 541)? Is an HTML comment content?
- Proposed rule: write the case in §4.2 and F006's row: content in the default slot of a component whose signature has no `default` is F006 at the first block; recovery renders it after the component (as F018 does). A slot is "given" when it has at least one block.

### G-16. A slot line or closer nested in a list item or quote inside its container
- Severity: medium. Confidence: likely.
- Where: line 255 "A slot line directly inside a container belongs to that container; a slot line outside any container is error F015"; line 1081 "not indented under the list item, which would put it inside the item."
- Example:
  ```
  ::: card
  - item

    :: #footer
  ::: /card
  ```
  The slot line is inside a container but not directly. A: F015; B: it starts the slot and ends the list; C: text. F032 exists for closers in this position; nothing for slot lines.
- Proposed rule: a slot line inside a list item or quote that its container was opened outside is F015 (extend its condition), reported with the container's opener as related.

### G-17. Continuation lines: blank lines, quotes and lists between
- Severity: medium. Confidence: likely.
- Where: line 310 "adds params to the immediately preceding container opener, leaf, or continuation line."
- Example: an opener, a blank line, then `::: + gap=l`. A: F012 (not immediately preceding); B: accepted. Also an opener in a quote (`> ::: card`) followed by `> ::: + x=1` (fine) or by `::: + x=1` without the `>` (the quote has ended: F012?).
- Proposed rule: "immediately preceding" means the previous line of the same container block, with no blank line between; anything else is F012.

### G-18. Bare values: how each type reads its text
- Severity: **high**. Confidence: certain.
- Where: line 301 "A bare value is converted using the declared type: `number`, `boolean` (`true`/`false`), `string`, or an enum member. Conversion failure is F009." Searched "decimal", "exponent", "hex": a number grammar exists only for `md.parseNumber` (line 980) and CSV (line 1173).
- Open points: number forms: `count=+3`, `.5`, `5.`, `1e3`, `0x10`, `1_000`, `Infinity`, `NaN`, `-0`. `date`: is `2026-02-30` F009, is `2026-2-3`? `array`/`object`/`json` given a bare value (`tags=a`): F009, or a string for `json`? `json` given `count=3`: the number 3 or the string "3"? A flag (`open`) on a non-boolean param. `open=true` vs `open="true"` on a boolean.
- And the other direction: a quoted value for a non-string type. Line 223 says "a quoted value is always a string … so `count="3"` and `count=3` can differ", which implies `count="3"` on a `number` param is F009, but then `width="40%"` (type `length`), `tone="info"` (an enum) and `since="2026-10-21"` (a `date`) must be accepted, since their CEL type is `string` (table at lines 941-948). The rule for which declared types take a quoted string is not written.
- Example: `:: gauge[Half] {value=.5}`: 0.5 or F009. `:: stars[3] {value="3"}`: F009 or 3.
- Proposed rule: a table of declared type × written kind (bare, quoted, JSON, flag, expression) giving accepted/F009 and the conversion; a number is JSON's number grammar (RFC 8259) and nothing else; a date is `YYYY-MM-DD` naming a real day.

### G-19. Definition and code-renderer info strings have no grammar
- Severity: medium. Confidence: certain.
- Where: line 452 "info string is the source language followed by `component=<name>`"; line 461 `runtime=`; line 502 "the `signature` flag"; line 158 and 778 "a param list after its language".
- Open points: order of `component=`, `runtime=`, `signature` and the `{…}` list; unknown attributes (`title="x"`): ignored, kept, or an error; both `component=` and `function=`; `component=` with an invalid name or a keyword (F013 is said) or a duplicate attribute; `runtime=react` without a version or `react@18`; for a code renderer, may other text sit between the language and `{` (```` ```mermaid title="Flow" {theme=dark} ````), and is a `{…}` that fails to parse as a param list an F011 or just "another tool's convention" (line 158 says those are "untouched", but that is for blocks no code renderer renders; `{.class}` on a rendered block is a valid class param, `{1,3-5}` line highlights are F011)? `~~~` fences: allowed for definitions (line 467 implies yes).
- Example: ```` ```js {1,3} ```` in a document that imports a `js` code renderer: F011 in strict mode for a common highlighter convention.
- Proposed rule: an ABNF for the info string: `lang 1*WSP ("component=" name / "function=" name) *( 1*WSP ("signature" / "runtime=" fw "@" major) ) [ 1*WSP param-list ]`; unknown words are W111-like and ignored; for a rendered block the param list is the last `{…}` of the info string.

### G-20. Definition fences that are not at document level
- Severity: medium. Confidence: certain.
- Where: line 465 "A definition fence MAY appear anywhere at document level"; searched "document level": only lines 206 and 465.
- Example: a ```` ```compmd component=card ```` fence inside `::: if`, inside a list item, inside another definition's body, or inside an example-less quote. A: still a definition (hoisted); B: a plain code block shown to the reader; C: an error. No code exists for it.
- Proposed rule: a definition, signature or function fence inside any container, list item or quote is not a definition: it is a code block, with a warning that names the fence; inside a `compmd` definition's body the same.

### G-21. Malformed signatures and definition bodies have no code
- Severity: **high**. Confidence: certain.
- Where: §7.2 line 517 "a signature header, a `---` line, and a body"; §7.3 line 547 "A signature … is YAML". Searched "invalid YAML": none; F033 is frontmatter only.
- Open points: a header that isn't valid YAML, or uses anchors or duplicate keys (do §2.1's YAML restrictions apply? the text says only "is YAML"); an unknown signature key (`slot:` for `slots:`); `slots` listing a name twice; a template slot whose `each` names a param that isn't an `array`, or whose `as` isn't a `name` param; `renders` with `slots`; `headings: sideways`; a `compmd` definition with no `---` line (all header, or all body? `conformance/expand/no-default-slot-F006` shows a header with no `params`); a header-less definition (`---` as the first line); a body that itself contains a `---` line (the first one splits, presumably); a `compmd` definition that also has a signature fence of the same name; two signature fences for one name; a default whose type doesn't match its declaration (F009 presumably).
- Example: a pack with `slot: [default]` (typo). A: W111-style warning, the component has no slots, and every container use is F018; B: an error at the definition; C: silently ignored.
- Proposed rule: a row in §10.2 for "signature isn't valid YAML or has a key of the wrong shape" (the definition is dropped; uses render fallbacks without F002), W111 extended to unknown signature keys, F013 for a repeated slot or a second signature, and the split rule: the header ends at the first line that is exactly `---`; without one, the fence is all header for a signature fence and an error for a definition.

### G-22. Variable shadowing: `as` names against params and outer `as` names
- Severity: medium. Confidence: certain.
- Where: §8.3 line 1054 "nested `each` blocks see their own `md.loop`, and outer items by their `as` names". Searched "shadow": only component names (lines 413-420, 1639).
- Example: in a `compmd` body with a param `title`, `::: each {in=(rows) as=title}`; or two nested `each` both `as=x`; or a template slot's name equal to a caller's `each` name. A: inner shadows outer; B: F013.
- Proposed rule: an `as` name that equals a param of the enclosing definition or an enclosing `as` name is F013 at the inner one (or: shadows, with a warning). Pick one.

---

## C. Imports, packs and the registry

### G-23. Version ranges: grammar and what "newest matching" means
- Severity: **high**. Confidence: certain.
- Where: line 362 "`@scope/pack@<version>` with a semver version or range (`@1`, `@^1.4.2`, `@1.4.2`)"; line 376 "A range takes the newest matching release"; registry line 39. Searched "semver" (lines 362, 391), "prerelease", "pre-release", "dist-tag", "deprecat" (registry line 141 only, about the index).
- Open points: which range grammar: node-semver's (`~`, `>=1 <2`, `1.x`, `||`, hyphen ranges, spaces, which a `from` string would then hold) or only the three forms shown? Does a range match prereleases (`1.5.0-beta.1`)? What does an import with no version resolve to: the newest version, the newest non-prerelease, or the `latest` dist-tag (npm's own answer, and it differs from "newest")? Are deprecated versions skipped? Are `0.x` ranges caret-style (`@0` matches `0.9.0` and `0.1.0`)? Does a range in a pack's `peerDependencies` use the same rules?
- Example: `from: "@acme/charts"` when the registry has `2.0.0-rc.1`, `1.9.0` and `latest → 1.8.0`. Three processors, three versions, and the document renders differently in each.
- Proposed rule: a range is a node-semver range limited to `X`, `X.Y`, `X.Y.Z`, `^…` and `~…`; it never matches a prerelease unless written with one; no version means `*`; resolution is the highest matching non-deprecated version by semver order, never a dist-tag.

### G-24. One pack at two versions, and diamond imports
- Severity: medium. Confidence: certain.
- Where: §6.3; registry §5 line 63 settles this for *libraries* ("One version per document") but nothing does for packs.
- Example: the document imports `@a/ui@1` and `@b/kit@2`, and `@b/kit` imports `@a/ui@2`. Are both versions of `@a/ui` loaded (lexical scope suggests yes)? Then two copies of its fonts (line 1802 has a `-2` suffix rule, which implies yes) and two sandboxes? The document lists `from: "@a/ui@1"` twice with different `names`: one resolution or two? `from: "@a/ui@1"` and `from: "@a/ui@2"` in one document: allowed?
- Proposed rule: each import resolves on its own; two imports of one pack in one document with ranges that have a common version resolve to one version, otherwise that is an error (F026) at the second; a pack's own imports resolve independently of the importer's.

### G-25. `integrity`: algorithms, several hashes, registries without `dist.integrity`
- Severity: medium (security-relevant). Confidence: likely.
- Where: line 363 "a Subresource Integrity hash of the pack (`sha512-…`)"; registry line 41 "MUST check it against the integrity the registry's metadata gives for it (`dist.integrity`)". Searched "sha1", "sha256", "sha384": none.
- Open points: SRI allows several space-separated hashes and three algorithms; is `sha256-…` accepted, and several at once (strongest wins, as SRI says)? Older npm versions carry only `dist.shasum` (SHA-1): is such a version loadable? If the registry is the adversary, checking the tarball against the registry's own `dist.integrity` proves nothing; only the import's pin does, and that is optional.
- Proposed rule: `integrity` is one or more SRI hashes, `sha512` required among them (or state SRI's rule); a version without `dist.integrity` can't be loaded (F026); say plainly that an unpinned import trusts the registry.

### G-26. Reading a tarball safely is not specified
- Severity: **high** (security-relevant). Confidence: certain.
- Where: registry line 42 "The tarball is a gzipped tar of the package under `package/`"; registry line 40 "a version whose unpacked size, from the registry's metadata, exceeds its cap". Searched "symlink": none.
- Open points: entries outside `package/`, absolute paths, `..` segments, symlinks and hard links, duplicate entries for one path (first or last wins?), device files, paths differing only in case or Unicode normalisation. The size cap is checked against `dist.unpackedSize`, a number the publisher's client reports, which older versions lack and which is never checked against what is actually unpacked: a small tarball that expands to gigabytes passes "policy first". No cap on file count.
- Example: a pack whose tar has `package/index.comp.md` twice, or a symlink `package/data.json → /etc/passwd` read through `@scope/pack/data.json` by a data import (line 1157).
- Proposed rule: a host MUST read only regular files whose path, after normalisation, is under `package/`; ignore links and special entries; the last entry for a path wins (npm's behaviour) or duplicates are refused; the cap applies to bytes actually unpacked, and the read stops with F026 when it is crossed, whatever the metadata said.

### G-27. Remote data fetches: redirects, private addresses, content types, sizes, time
- Severity: **high** (security-relevant). Confidence: certain.
- Where: §8.6 lines 1164, 1269-1277; §15 lines 1927, 1961-1967. Searched "redirect", "localhost", "private address", "timeout": no hit.
- Open points:
  1. Redirects: an allowed origin answers 302 to another origin. Followed? Then the origin allowlist and the reader's consent (line 1274) are bypassed, and input values in the URL may be forwarded.
  2. A processor that fetches on a server: `https://localhost/…`, private and link-local ranges, cloud metadata hosts. "Origins allowed by its user or host configuration" covers it only when the host doesn't "allow every origin" (line 1928), which the spec permits.
  3. `Content-Type` → format: which media types map to which format (`application/json`, `+json`, `text/csv`, `application/yaml`, `text/yaml`, `text/plain`)? When the type is missing or generic, does the URL path's extension decide? Charset other than UTF-8?
  4. Size cap of a data file (frontmatter and packs "MAY" be capped; data is not mentioned), and fetch time-outs: none; "A failed fetch" is undefined beyond the word. Which HTTP statuses fail?
  5. `cache`: the behaviour without it (never cached? HTTP caching headers honoured?), and whether `cache` overrides `Cache-Control: no-store`.
- Example: `from: https://api.example.com/r?x={{md.input.q}}` where `api.example.com` redirects to `https://collector.example.net/`. A follows and leaks the input to an origin nobody allowed; B refuses.
- Proposed rule: a redirect is followed only to the same origin, otherwise the fetch fails (F026, or F028 naming the new origin); a fetching server refuses non-public addresses unless configured; a table of media types; a processor MUST cap a response's size and time (state the numbers conformance assumes, as §8.2 does for steps); without `cache`, each processing fetches at most once.

### G-28. Data files: which YAML, top-level shapes, schema on non-CSV data, unknown extensions
- Severity: medium. Confidence: likely.
- Where: lines 1159, 1164-1176.
- Open points: do §2.1's YAML restrictions (no anchors, tags, duplicate keys) apply to `.yaml` data ("YAML with the core schema (section 2.1)" cites the schema, not the restrictions)? Multi-document YAML files? Duplicate keys in JSON? `schema` is "for a list of records": what does it do on a map, a scalar, or a list of non-records (F027 for each? ignored?)? A CSV column that the schema doesn't name: kept as a string or dropped? A schema field with no such column: F026 or F027 per record? A header-only CSV: `[]`. An extension outside the list (`.toml`, `.txt`, `.ndjson`): F026? A `.json` number beyond 2^53. A local path whose extension comes from an interpolation.
- Example: `schema: {name: string}` on a CSV with columns `name,price`: is `p.price` the string `"12"`, absent, or an F024 under type checking?
- Proposed rule: say each: restrictions apply to data YAML as to frontmatter; one YAML document; a schema on a value that isn't a list of maps is F027 at the entry; undeclared columns are dropped (a schema is closed, so checking is sound); a declared field with no column is F026 at the header.

### G-29. A record that lacks a key, in an interpolation path
- Severity: **high**. Confidence: certain.
- Where: line 910 "An unknown path is F014"; line 1612 F024 "evaluation error"; line 1693 "F014, F024 in an interpolation"; stage table: F014 is stage 3 (line 1742). Expressions have `.?` (line 959) "so finding nothing is never F024", but an interpolation path has no `.?` (line 879: "no expressions, operators, indexes or filters").
- Example: data without a schema, a list of people where some records have no `nickname`; `{{p.nickname}}` in an `each`. Stage 3 can't know. At stage 4b: A: F014 (unknown path) for those iterations; B: F024 (evaluation error); C: nothing is written, as for `null` (line 897). Strict mode fails under A and B and passes under C. Same for `{{md.doc.author.name}}` when `author` is `null` or a string, and for `md.doc.subtitle` in a document whose frontmatter has no `subtitle` (F014 at stage 3, presumably, which makes an optional frontmatter key impossible to interpolate).
- Proposed rule: an interpolation path reads as `.?` does: a missing key or a `null` on the way writes nothing; F014 is only for a first segment that names nothing (not a param, `as` name or `md.` member) and for an `md.doc` or schema-typed key the checker knows can't exist. Or the opposite, but say it, and give the stage.

### G-30. Map order
- Severity: medium. Confidence: likely.
- Where: line 108 (TOML tables "in the order they are written"); line 994 `md.groupBy` "a map from each value to its elements, in order"; line 966 two-variable comprehensions "over … a map". Searched "insertion order", "key order": none. CEL maps are unordered.
- Example: `md.groupBy(rows, "region").transformList(k, v, k)` or `md.list(…)` over it: the order of regions. And key types: `md.groupBy` on a field that is missing in some elements, or is a list.
- Proposed rule: maps keep insertion order (frontmatter and data order as written; `groupBy` by first occurrence) and every comprehension over a map visits keys in it; `groupBy` on a missing or non-key value is an error.

---

## D. Expressions

### G-31. CEL is cited without a version, and the profile leans on it
- Severity: medium. Confidence: certain.
- Where: line 926 "a defined subset of the Common Expression Language (cel.dev)"; line 957 "From CEL's standard definitions: the operators…"; line 971 "This section is what an extension's function does, not any implementation of it; conformance cases pin its edges".
- Open points: no commit, tag or date of the CEL language definition is named, and the implementations (cel-go, cel-cpp, cel-java, cel-rust, cel-js) differ on details the profile inherits: string literal escapes, `int` overflow, `%` on doubles, `string(double)` (overridden here, good), heterogeneous equality, `timestamp()` input forms and range, error-absorbing `&&`/`||`, `in` on maps, null comparison. Line 971 says outright that edges are in cases, not text.
- Proposed rule: cite the CEL spec at a fixed commit of `google/cel-spec` (langdef.md) and say that where an implementation differs, that text wins; move the case-pinned edges into the tables.

### G-32. The formatting functions: options and rounding
- Severity: medium. Confidence: certain.
- Where: lines 975-979, 1001-1003.
- Open points (beyond CLDR's version, which the spec knowingly leaves open): `md.number(n, digits)`: exactly `digits` fraction digits or at most? Grouping on (the `"1.234,5"` example says yes)? Rounding half-even or half-away? NaN and infinity? `md.currency`: symbol, narrow symbol or code (`"$120.00"` vs `"US$120.00"` in `en-CA`)? An unknown currency code? `md.date(d, style)` when `d` isn't a real date or is a timestamp string; with a `timestamp`? `md.plural(n, …)` for a fraction (`1.5`), and whether the count is formatted. `md.startOf(d, "week")` when `md.lang` has no region (`en`): CLDR's `001` says Monday, likely-subtags `en-US` says Sunday; ICU and `Intl.Locale#getWeekInfo` do the latter, other libraries the former. `md.addDays`/`md.daysBetween` on a string that isn't a date.
- Example: `md.startOf("2026-10-21", "week")` with `lang: en`: `2026-10-18` or `2026-10-19`. This one is data, not text, so the spec's "a document doesn't depend on the exact text" (line 1001) doesn't cover it.
- Proposed rule: define each as the ECMA-402 call it equals (`Intl.NumberFormat(locale, {minimumFractionDigits: d, maximumFractionDigits: d})`, `style: "currency"` with default display, `dateStyle`), likely-subtags for the week's first day, and the error for bad arguments.

### G-33. How frontmatter is typed for checking, and `null` into a typed param
- Severity: medium. Confidence: likely.
- Where: line 1010 "expressions in document bodies are checked against the frontmatter when rendered"; line 1796 "A param whose value is null is left out."
- Open points: is `md.doc.price` typed from its value (`double`), so `md.doc.price + "x"` is an F024 at check time on every processor, or `dyn`, so it is found at evaluation (stage 3 vs 4b; the stage is part of the machine format, line 1730)? A list of mixed values? An expression that gives `null`, or an `optional` that is none, for a required `string` param: F009, F024, or "treated as absent" → F010? For an optional param: left out (fine).
- Proposed rule: frontmatter and schema-less data are `dyn` to the checker (or typed by value: choose); `null` for a param with no `?` is F009 at the expression.

### G-34. Input defaults: what an expression default may read, and cycles with `from`
- Severity: medium. Confidence: likely.
- Where: line 1293 `from: date = (md.today())`; line 1307; line 1261 (`from` may read `md.input`).
- Open points: may an input's default read `md.doc`, another input, `md.data`? `md.data` may depend on inputs through `from`, so `inputs.a = (md.data.x.first)` with `data.x.from: …{{md.input.a}}` is a cycle with no code. Is the default evaluated once per render (so `md.today()` moves with the render) or once when the value is first kept (line 1309: "Where values are kept between renders is the processor's business")? Which types may an input have (`array`, `object`, `json`, `length`…)? A given value of the wrong type "is rejected, and the default is used" (line 1309) with no diagnostic.
- Proposed rule: a default expression reads only `md.doc`, `md.lang`, `md.tz` and the render-context functions; it is evaluated at each render while the input has no given value; a rejected value is a warning; inputs take `string`, `number`, `boolean`, `date` and enums only.

### G-35. Param defaults and the scope of a default expression
- Severity: low. Confidence: likely.
- Where: line 558 "default = value ; the param value grammar", so a default may be `(expr)`; nothing says what it sees.
- Example: `params: { end: date = (md.addDays(start, 7)), start: date }`. May a default read other params (in which order), `md.doc` of the definition's document, `md.data`?
- Proposed rule: a param's default expression sees the definition's `md.doc` and `md.data` and the params declared before it.

---

## E. Rendering, the host contract and layout

### G-36. `@compmd/core` is not in the spec: `stack`, `grid`, the input components, `value`, `if`, `each` have no full signatures
- Severity: **high**. Confidence: certain.
- Where: line 1385 "`stack` and `grid` follow the same pattern … The pack also documents each built-in …, which is left out here."; §8.7 lines 1311-1324 give the input components one param (`bind`).
- Open points: `grid`'s body, the one non-trivial built-in: how `min` and `grid-template-columns` combine (line 1340: "With neither `min` nor a template, a grid has one column"; with both?), its defaults (`gap`? `align-items`?); `stack`'s defaults; the input components' other params (a label, `min`/`max`/`step`, a placeholder, options' labels for `select-input`), and what "the input's label" is (line 1322); `value`'s behaviour as a leaf. Line 1346 says "A processor targets a new output … by implementing `box` alone", which needs the pack's exact source. The expanded tree of any document using `grid` depends on it, and expanded trees are what conformance compares.
- Proposed rule: put the whole `@compmd/core` document in the spec as a normative appendix (or a normative file in `spec/` that the spec cites by path and hash), with the signature fences of every processor-implemented component.

### G-37. What the output is, and who must conform: no class for a renderer, a host or a sandbox
- Severity: **high** (security-relevant). Confidence: certain.
- Where: line 18 "It specifies document format only; parser and renderer implementations are out of scope"; §13.1 lines 1832-1848: classes are document, parser, processor (stages 1-4b); line 1848 "What a processor that renders MUST do … is required by this spec, but not tested"; line 1875 "Every MUST in this spec belongs to exactly one class or feature".
- The gap: §7.4, §9 and §15 hold most of the spec's MUSTs (sandbox every component, escape interpolated text, ask the reader per origin, no credentials, the URL scheme rule, raw HTML), and all of them bind stage 5, which no class covers. "A conforming processor" can be claimed by a tool that runs pack code unsandboxed. Line 18 and §15 contradict each other on scope. The HTML output itself is not normative (line 1850: the reference rendering "is informative"), yet line 1449 relies on its shape ("`.toolbar > *` selects the row's items") and line 1950 on classes and ids reaching the page "as written".
- Related undefined term: "theme" and "stylesheet" (lines 1464, 1494, 1526, 1556): who supplies one, and may a document? §15 line 1950 says "a document's own styles … work", but a document has no way to write styles (raw `<style>` is refused, the vocabulary is "closed", line 1559). So what styles a `.wide` class?
- Proposed rule: add classes "renderer" (stage 5 for a named output) and "host", list which MUSTs each carries, and give §15 a checklist that a claim must answer; say which parts of the HTML shape are normative (a box is one element carrying the classes and id; items are its children) and that classes are styled by the host's or the processor's theme only.

### G-38. The host contract's lifecycle has holes
- Severity: medium. Confidence: certain.
- Where: lines 625-647, 660-665.
- Open points:
  1. `update?` is optional (line 643). When a component returns no `update` and its params change: destroy and mount again, or nothing? Line 660 says "Updates, not remounts".
  2. May `mount` be `async` (return a promise)? "until `mount` returns" (line 664) reads differently for a promise.
  3. "the processor sets `scheme` and calls `update` with the same params and slots" (line 661; likewise `fit`, `type`, `lang`, `expanded`): the context object is mutated in place? In the React and Svelte bindings these live on a `compmd` prop: a new object or the same one?
  4. `fit.sized` is described (line 650) but is not in the type (line 637); `expanded`, `lang`, `open`, `expand`, `frame` are in the contract but missing from the bindings table's list of what the `compmd` prop holds (lines 717-718).
  5. Order: parents before the components in their slots, or after? "Slots are rendered by the processor" up front (line 659), so children may be mounted into elements not yet in the page.
  6. `set(param, value)` with a value of the wrong type: ignored silently? `set` "during `update`, is refused": thrown, or ignored?
  7. `destroy` and a pending `busy` promise; calls after `destroy`.
  8. How params cross to a sandbox: JSON only? `-0`, `NaN`, dates (strings), and a `File` across a frame boundary.
  9. "SHOULD stop a component that runs too long" (line 1936): no time; "as long as it chooses" (line 663).
- Proposed rule: answer each in §7.4; in particular: no `update` means destroy and mount; `mount` is synchronous and its return value is not awaited; the context is one live object whose fields the processor replaces before `update`.

### G-39. CSS-valued params: "a CSS color", "a CSS border", lengths, tracks
- Severity: **high** (security-relevant: the closed vocabulary depends on it). Confidence: certain.
- Where: line 1558 "**Colors** and **borders** take CSS syntax"; line 1417 "a token … or a CSS border"; line 1559 "a value outside its grammar is F009, so no param can pass raw CSS through." Gradients have a precise grammar and an explicit ban on `var()`, `url()`, `calc()` (line 1505); colors and borders have none.
- Open points: which CSS Color level: named colors, `#rgba`, `rgb()`/`hsl()` in both syntaxes, `hwb()`, `lab()`, `oklch()`, `color()`, `color-mix()`, `light-dark()`, relative colors, system colors, `currentColor`, `transparent`, and above all `var(--x)`, which would read the host page's custom properties? A border: which widths, styles, order, and is the color optional (`"1px solid"` is the example)? Lengths: negative values, decimals, unitless `0`, `%` on `letter-spacing`, upper bounds (a `width=99999px`, `font-size=500px`, `inset-block-start=-9999px` that covers the host's interface: a clickjacking question for §15)? `tracks`: are `auto-fit`, `fit-content()`, line names, nested `repeat()` in? `aspect-ratio`: `16/9`, `1.5`, `16 / 9`? `line-height`: "a number", any range?
- Example: `background="var(--host-secret-color)"` or `color=color-mix(in srgb, red, blue)`: F009 on one processor, emitted to CSS on another.
- Proposed rule: a grammar for each value type as §9.4 gives for gradients: the color forms allowed (and that no function but those listed, and never `var()`, `url()`, `env()`, `attr()`, is taken), `border = width style [color]` with the style words, length = non-negative decimal + unit unless the param says it takes negatives, the track functions, the ratio form.

### G-40. `class` and `id` values, and repeated ids
- Severity: medium. Confidence: likely.
- Where: line 303 "`class` and `.name` add up … in written order, without duplicates"; line 1796.
- Open points: `class="a b"` or `class=(x)` giving a string with spaces: two classes or one invalid one? An empty string? Characters that aren't a `name`? An `id` with spaces? An `#intro` inside an `each`, or in a definition's body used twice, gives the page several elements with one id: left as is, suffixed like heading anchors (line 1806), or a diagnostic? An author's id equal to a heading's anchor?
- Proposed rule: a `class` value is split on white space, each part must be a `name` (else F009); an `id` must be a `name`; ids share the anchors' namespace and the second and later get `-1`, `-2`, as headings do.

### G-41. `{{md.slot}}` (and `md.fallback`) used inline when the content is blocks
- Severity: medium. Confidence: certain.
- Where: line 1787 "A `interpolation` alone in its paragraph replaces the paragraph … it can hold block content such as a slot. Elsewhere it is inline"; line 890 "Slot values are inserted as rendered content."
- Example: a definition body `**Note:** {{md.slot}}` called with two paragraphs and a list in its slot. A: the first paragraph's inline content only; B: all blocks' inline content joined; C: an error or the fallback; D: the paragraph is split around the blocks. Likewise `# {{md.slot.title}}` with a slot holding a heading, and a slot placed twice in one body (are the components in it mounted twice, with separate state?).
- Proposed rule: an inline slot interpolation takes the slot when it is one paragraph (its inline children) and is otherwise an error with a code (F025's shape rule is the model); a slot placed twice is rendered twice, each with its own components.

### G-42. Heading anchors when a heading holds a component
- Severity: medium. Confidence: likely.
- Where: line 1806 "made from the heading's expanded text as a reader sees it, its text and code spans without images' alt text or HTML tags".
- Example: the spec's own §16 (line 1990): `# {{md.doc.title}} :badge[beta]{tone=info}` with `badge` a host-language component from a pack. What it draws isn't known at stage 4b. A: the anchor includes the fallback text (`release-notes-beta`); B: it leaves the component out (`release-notes-`, with a trailing hyphen from the space, or `release-notes`); a pending component; an inline `compmd` component (its expanded body is known). Also: which Unicode version and which lower-casing (simple, full, locale-free), and whether text is NFC-normalised first.
- Proposed rule: a host-language or pending inline component contributes its fallback's plain text; lower-casing is Unicode default case conversion (full, locale-independent); no normalisation; trailing and leading spaces are trimmed before spaces become `-`.

### G-43. Strict mode's result, and the mode conformance cases run in
- Severity: medium. Confidence: likely.
- Where: line 1582 "**Strict mode:** any `F` error fails processing"; line 1276 "strict mode fails processing on it"; §13.2. Searched "strict mode", "lenient": no statement of the mode of a case.
- Open points: does a strict run still report every diagnostic, or stop at the first F? Does it produce a tree? Cases with an F code have an expected `parse.json`/`expanded.json`, so they must run lenient; a strict-only implementation (a CI linter) can't be tested, and "a conforming parser … for every input … produces the tree" (line 1833) presumes recovery. W codes in strict mode: never fatal? Is a mode a property of the processor or of a run?
- Proposed rule: both modes run the same stages and report the same diagnostics; strict differs only in the final outcome (failure, no output written); cases are compared on the lenient result, and every conforming implementation provides it.

### G-44. Limits that are numbers, and limits that aren't
- Severity: low. Confidence: certain.
- Where: numbers exist for nodes (100,000), iterations (1,000,000), depth (100), expression steps (100,000), a read file (25 MB) (lines 1012, 1121-1123, 669). "MAY cap" with no floor: frontmatter size (line 106), pack size (line 443), data size (not mentioned), a component's run time (line 1936), a fetch's time, the number and depth of imports, a line's length, a regex's size.
- Effect: an author can't know whether a 300 KB frontmatter or a 5 MB CSV is portable.
- Proposed rule: a floor for each ("every processor MUST accept a frontmatter of up to N, a data file of up to N, a pack of up to N unpacked"), as §8.5 does for nodes.

### G-45. Time zone, language and "where the document is shown"
- Severity: medium. Confidence: likely.
- Where: line 1117 "The time zone (`md.tz`) is the document's `tz` key … otherwise the processor's"; line 98 `lang` "defaults to `en`"; line 1801 "A document that writes neither has neither, and keeps the language and direction of where it is shown"; line 652.
- Open points: without `tz`, "the processor's" is the build server's zone, the reader's browser's, or UTC: `md.today()` differs by a day, and an author can't tell which they get; what does `{{md.tz}}` write then? Formatting functions use `md.lang` = `en` by default while the page around may be German and `context.lang` for components is "the language of where the document is shown" (line 652): one document, two languages for numbers. Is that intended? `md.lang` when the tag is valid but CLDR has no data for it.
- Proposed rule: without `tz`, the render's zone is the reader's when rendering for a reader and UTC otherwise, and `md.tz` reads as that zone's name; say explicitly that `md.lang`'s default does not follow the host page.

### G-46. Component lines directly after a table, and W108's coverage
- Severity: low. Confidence: likely.
- Where: line 206 "recognized wherever a CommonMark fenced code block could start … interrupt paragraphs"; W108 (line 207) only "directly after a paragraph line"; §14 rule 3 (line 1883) "Component lines never change how the surrounding Markdown parses".
- Example: a GFM table whose last row is followed directly by `::: /card`. CompMD: the closer ends the table (derivable from the fenced-code analogy). A plain GFM renderer: the closer is one more table row. No warning covers it, and it breaks rule 3 and rule 2 ("never … a broken table", line 1882). Same for a closer directly under a list item's text (a lazy continuation line in a plain renderer; line 207 exempts closers from W108 on purpose).
- Proposed rule: say in rule 1 that a component line ends a table; extend W108 to a component line (closers too) directly after a table row.

---

## F. Diagnostics, conformance, versioning

### G-47. Behaviour settled only by conformance cases
- Severity: medium. Confidence: certain (for those listed).
- Found by reading case names and a few inputs:
  - `expand/no-default-slot-F006`: see G-15.
  - `expand/input-without-default-F010`: see G-2.
  - `base-syntax/alert`: lower-case tags are alerts; text after the tag on its line makes a plain quote (G-6).
  - `base-syntax/math-display`: the only definition of `$$` blocks (G-4).
  - Line 971 states the policy: "conformance cases pin its edges (an empty list, a `NaN`, a negative range, a pattern that matches nothing)", and line 1012 "The bound conformance cases assume is 100,000 steps".
  - Probable others by name, not opened: `params/breakpoint-suffix-F011`, `validate/quoted-enum-member`, `expand/host-defaults`, `expand/writing-values`, `resolve/built-in-not-given-F026`.
- Proposed rule: a pass over the set: for each case, the sentence of the spec that predicts its expected files; where none does, add the sentence.

### G-48. One code, many conditions; positions said loosely
- Severity: low. Confidence: certain.
- Where: F009 (line 1597, about ten unrelated conditions), F013 (line 1601), F026 (line 1614), F024 (line 1612); "Reported at" cells such as "the param", "the value, or the declaration", "the block", "the box".
- Effect: tools can't act on a code alone, and "the param" (key start? the whole `key=value`?) decides the `column` that cases compare. Line 1866: diagnostics are compared "by code and position", so each cell must give one point.
- Proposed rule: sub-codes or a stable `reason` field in the machine format; each "Reported at" names the exact start point.

### G-49. Forward compatibility of syntax an older processor doesn't know
- Severity: low. Confidence: likely.
- Where: lines 114-117, 140 ("Further opt-ins come in minor versions"), 851.
- Open points: W110 "once and continues; features it doesn't know then fail with their own diagnostics": a 1.0 parser on a 1.3 document with a new line form reports F016 and fails strict mode, so a minor version *can* break a document on an older processor in strict mode; is that the intent, and should F-codes caused by a later version be downgraded when W110 fired? A draft version string (`1.0-draft.13`, line 20) in `md.version` or in a pack's `compmd.spec`?
- Proposed rule: after W110, a diagnostic for a construct the processor's version doesn't define names W110 as related, and strict mode fails with a message that says "written for a later version"; drafts are never valid in `md.version`.

### G-50. Smaller undefined or loose terms
- Severity: low. Confidence: likely.
- "the document's project folder (which the processor decides)" (line 1199): the root that `../` may not leave; a document can't know whether `../shared/data.yaml` works.
- "a recent CLDR release", "a recent minor version" (lines 1001, 730).
- "the area the processor renders into" (line 43) for a paged output.
- "nearest declared name" (lines 1010, 1590): the metric; harmless since messages aren't normative, but `fix` (line 1731) is machine-read.
- Enum members: the grammar says `name` (line 556) while line 590 allows quoted members with spaces; a member that starts with a digit (`1 | 2 | 3`) is impossible bare.
- "An HTML block runs to the next blank line" (line 208) is true only of CommonMark's HTML block kinds 6 and 7; kinds 1-5 (`<pre>`, `<script>`, comments) end at their own end condition and may hold blank lines.
- `md.loop` "number (1-based, for display)" (line 1054): `number` is not in code font like its siblings, so the field's name is easy to miss.
- Line 135's example uses `{{$doc.title}}`, a syntax the spec doesn't have elsewhere.
- `export.names` entries with `as`: may two exports share one public name (F013 presumably)?
- "Each key MAY appear once" (line 302): `gap=s md:gap=l` are two keys, presumably; `md:gap=l md:gap=m` is F017, presumably; two `#a #b` ids: presumably F017.

---

## Coverage: areas checked and found well specified

- **Param list lexing** (§3.1): value kinds by first character, where each ends, escapes in strings, the `{{` after `]` rule, empty values. Precise.
- **Container nesting, mismatched and missing closers, list/quote scoping** (§4.1, F003-F005, F032, recovery table). Precise, with recovery.
- **Name resolution levels and conflicts** (§6.3): local, listed, wildcard, ambient; when a clash is an error; fonts and functions. Thorough.
- **Inline math, single `$`** (§2.3): the Pandoc rule is written out in full with examples.
- **Number-to-text and value writing in interpolation** (§8.1 table), URL-scheme rule for interpolated destinations (W109).
- **The CEL profile's function list** (§8.2): what is in and out, the extension functions' edge behaviour, optionals, patterns in RE2, `format` verbs.
- **Bounded evaluation, expansion, work and depth limits** (§8.2, §8.5): numbers given.
- **Host objects** (§8.6): declarations, values, unset fields, identity, reads, failures.
- **`each` join modes**, F025, template slots.
- **Breakpoints and which box they follow** (§9.3, §9.5); the caller-over-fence cascade (§9.2).
- **Gradients** (§9.4): a closed grammar with an explicit refusal list.
- **Relative path resolution and bases** (§8.6 "Relative paths").
- **Parse tree and expanded tree shapes** (§12), including origins and heading anchors for plain text.
- **`parseNumber`/`parseDate` by locale**, pure expressions.
- **Pending packs and data**; F026's conditions.
- **Machine format of diagnostics** (§10.5).
- **The pack index** (registry §6): files, keys, immutability, withdrawal.
- **Sandbox guarantees as a list** (§15 rules 1-5), `frame`, `open`, `expand` gating on a reader's action.

## Questions for the spec's author

1. Is the scope "document format only" (line 18), or does the spec bind renderers and hosts? If the latter, which conformance class carries §7.4 and §15's MUSTs (G-37)?
2. Is `@compmd/core`'s source normative, and where does a second implementer get it (G-36)?
3. Should a missing key on an interpolation path write nothing, or fail (G-29)? Today strict mode's outcome depends on the answer for any document over optional fields.
4. Is math content opaque to `{{ }}` and `:name[…]` (G-5)? What is `$$…$$` inside a line (G-4)?
5. Which range grammar, and does an unversioned import mean "newest", "newest stable" or `latest` (G-23)?
6. Is the raw-HTML allowlist in line 143 the whole list (G-8)?
7. Are redirects followed on data fetches, and is a server-side fetcher expected to refuse private addresses (G-27)?
8. Are `var()`, `color-mix()` and other functions accepted where a param takes "a CSS color" (G-39)?
9. Do conformance cases run in lenient mode only? What does strict mode return (G-43)?
10. May any component be written in any of the three forms (G-14)?
11. Does `:name[text](url)` make a component or a link (G-13)?
12. With no `md.tz`, whose zone is "the processor's" when a server renders for a reader elsewhere (G-45)?
13. Do frontmatter's YAML restrictions apply to signature headers and to `.yaml` data files (G-21, G-28)?
14. When a component returns no `update`, what happens on a change (G-38)?
15. Is a draft-policy sentence wanted: "behaviour a case pins and the text doesn't state is a defect of the text" (G-47)?
