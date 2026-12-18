# CompMD spec v1.1: missed-opportunity analysis

Reviewed: `spec/compmd-spec-v1.md` (version 1.1, last changed 2026-12-14, read in full) and `spec/compmd-registry-v1.md`. `docs/README.md` and a few designs were skimmed only to see whether an idea had been considered. The implementation was not read. Research date: 2026-12-18.

How to read the evidence:

- **Spec claims** carry section and line numbers of `compmd-spec-v1.md`. "Nothing" means I read the whole spec and also searched for the words given.
- **Claims about other formats** come from a web research pass on 2026-12-18 (sources at the end). Most pages were read through a summarising fetch, so exact wording should be re-checked before it is quoted in the spec. Items marked **[memory]** are long-stable documented behaviour not re-fetched that day; items marked **[unverified]** could not be confirmed.
- How each format looks on GitHub is inferred from the CommonMark and GFM rules, not rendered.

Two corrections to the review brief, found on the way:

1. **Nuxt MDC is not an IANA-registered variant.** The registry's `mdc` entry is "Markdown Checklists (MDC)", mdcspec.dev, a different format. Nuxt MDC and its successor Comark have no registration.
2. **`compmd` is in the registry already** (entry dated 2026-12-16), but the spec still says "`compmd` to be registered in IANA's Markdown Variants registry, RFC 7764, when version 1 is published" (§2, line 63), and `docs/README.md` still lists the registration as "drafted". See O-18.

## 1. Comparison table

| Format (state, Dec 2026) | Extension syntax | Data and expression model | In a plain CommonMark/GFM renderer | Security model for untrusted documents and third-party extensions | Formal spec and tests | Standardization |
|---|---|---|---|---|---|---|
| **CompMD 1.1** | `:name[..]{..}`, `:: name`, `::: name` … `::: /name`, `:: #slot`; definition fences | Frontmatter under `md`; typed params and signatures; CEL profile in `(…)`; `{{path}}`; data imports; inputs | Designed for it: one literal line per construct, fallback text required, checked by cmark and cmark-gfm (§14, §13.2) | Three trust levels set by the host; strict sandbox by default; no network; reader asked per origin; closed style vocabulary (§15) | ABNF for the line forms (§3.1), prose rules, JSON Schema of both trees, a conformance set with a traceability matrix (§13.2) | IANA variant `compmd`; single author; versioned spec with changelog |
| **MDX 3.1.1** (2025-08; no v4) | JSX tags, `{expr}`, ESM `import`/`export` | JavaScript | Poor: imports and `{…}` literal, JSX treated as raw HTML and mostly stripped | None: "MDX is a programming language… If you don't [trust your authors], it's unsafe" | No spec; BNF only in micromark extension READMEs; no shared suite | None |
| **Markdoc 0.7.0** (2026-12, active) | `{% tag %}…{% /tag %}`, annotations `{% … %}` | JSON-like attributes, `$variables`, config-defined functions, `if`; schema per tag | Tags show as literal `{% %}` text; body readable | "Fully declarative", no code in documents; components are the host's own; no document threat model published | peg.js grammar for tags; tests in repo; prose spec URL is 404 **[unverified]** | None; still 0.x |
| **MDC / Comark 0.10.1** (2026-12; `@nuxtjs/mdc` deprecated for Comark) | `::name{props}` … `::`, `#slot`, `:name[text]{props}`, `[span]{.class}`, YAML props block | Props, `{{ $doc.x \|\| 'default' }}` | `::` lines and `{…}` literal; the YAML props block can turn into a rule or setext heading | Not documented; components are the host's registered ones | None found | None |
| **Generic directives** (proposal 2014, not adopted; remark-directive 3) | `:name[..]{..}`, `::name`, `:::name` … `:::` (more colons outside) | HTML-like attributes only | Literal fence lines, body readable | "Safe assuming that you write safe handlers" | Prose README, no BNF | None |
| **Djot** (`@djot/djot` 0.3.2, 2024-12; slow) | Attributes on anything `{#id .c k=v}`, divs `:::`, spans, symbols `:name:`, comments `{% %}` | None (filters over the AST) | Not a CommonMark superset: emphasis differs, attributes literal | Raw HTML only when explicit; output not necessarily sanitized | Prose syntax reference designed for linear-time parsing; no formal grammar; 7 implementations | None; no 1.0 |
| **MyST / mystmd 1.15** (2026-12) | ```` ```{name} ````, `:::{name}`, `` {role}`text` ``, `(label)=` | Substitutions, `{eval}`, rich validated frontmatter | Mixed: colon fences readable, backtick directives become code blocks, roles leak as `{ref}` + code **[memory]** | None documented; plugins are arbitrary build-time code, loadable from URLs | `myst-spec`: JSON Schema AST and test file; "may change without notice" | IANA variant `myst`; MEP process (2 accepted) |
| **Quarto 1.10 / Pandoc 3.15** | Fenced divs, bracketed spans, attributes, shortcodes `{{< >}}`, `@fig-x`, `[@key]` | YAML metadata, variables, executable cells, Lua filters | Readable with moderate noise; grid tables don't render **[memory]** | Pandoc `--sandbox` (not filters or PDF engines); Quarto extensions "may execute code"; no sandbox | Manual and implementation; Pandoc JSON AST is the de facto interchange | IANA variants `pandoc`, `quarto`; no standards body. Quarto 2 (Rust rewrite, own parser) announced 2026-04 |
| **AsciiDoc** (Eclipse spec incubating, tags to 0.3.0) | Block delimiters, macros `name::target[attrs]`, `{attributes}` | Document attributes, counters, `ifdef`/`ifeval`, includes | Not Markdown | Asciidoctor safe modes UNSAFE/SAFE/SERVER/SECURE; "not a sanitizer"; extensions unrestricted | Spec, grammar and TCK planned; none ratified after almost six years | Eclipse Foundation Specification Process |
| **reStructuredText** | `.. directive::`, `` :role:`x` ``, `\|subst\|` | Substitutions | Not Markdown | Two coarse switches (`file_insertion_enabled`, `raw_enabled`) | Prose reference, doctree DTD | None |
| **Typst 0.15.1** | Markup plus a scripting language; `set`/`show`, `<label>`, `@ref` | Full language; `counter`, `query`, `context` | Not Markdown | No file, network or process access by convention; WebAssembly plugins isolated; no written security model yet | Reference docs and compiler tests | None; pre-1.0 |
| **Obsidian / Logseq** | `[[link]]`, `![[embed]]`, `^block-id`, `%%comment%%`, callouts; Bases in YAML | Properties; Bases formulas | Callouts degrade well; wikilinks, `^id` and `%%` leak | Application-level; plugins are trusted code | No spec ("no grammar is published") | None (JSON Canvas 1.0 is a separate open spec) |
| **GitHub (GFM 0.29 + extensions)** | Alerts, mermaid/geojson/topojson/stl fences, math | None | It is the baseline | Sanitizer allowlist; no scripts, styles, `class` | GFM spec 0.29 (2019), 677 examples; extensions since are undocumented in it | IANA variant `GFM` |
| **Marp / Slidev / reveal.js** | Marp: directives in HTML comments and frontmatter; Slidev: per-slide frontmatter, `::right::`, Vue; reveal: `<!-- .slide: -->` | Slidev: Vue | Marp and reveal degrade well (comments vanish); Slidev poorly | Slidev runs Vue; others are HTML | None | None |
| **Notion-flavored Markdown v2** (default from API 2026-12-01) | XML-like tags: `<callout>`, `<columns>`, `<synced-block>`, `<database>` | Databases referenced by URL, not expressed | Unknown HTML: dropped or unstyled | Service-side | Vendor docs | None |
| **Evidence Core** (2026-08) | Named SQL fences, Markdoc tags for components | SQL queries, `{{query}}` | SQL as code, tags literal | Build-time, trusted project | Vendor docs | None |
| **Observable Framework 1.13 / Jupyter / marimo** | ```` ```js ```` reactive blocks, `${}`; notebooks | JavaScript or Python | Code blocks | Arbitrary code; Jupyter per-user trust digest, untrusted HTML sanitized and JS not run | nbformat JSON Schema (Jupyter) | None |
| **Web Components in Markdown** | Raw HTML custom elements, `slot=` | Attributes, properties | GitHub strips hyphenated elements, keeps text children | The page's own scripts; Sanitizer API default removes custom elements | HTML standard | WHATWG |

What the table says about CompMD's position: **no other format here has all of a degradation contract, a sandbox for third-party components, and a conformance suite.** MyST and AsciiDoc have a spec effort without a finished one; every ecosystem except Typst treats extensions as trusted code; and the formats that degrade best (alerts, fences, HTML comments) are the ones CompMD already builds on. The opportunities below are therefore mostly about **document features technical writers expect** (references, numbering, reuse, comments) and **new readers of Markdown** (agents, streaming), not about the component model.

## 2. Opportunities, ranked by value

Each has: what others offer and why, what CompMD has, how it could fit, cost and risk, verdict, confidence (in the finding that the spec lacks it, and in the recommendation).

### O-1. Labels, numbering and references across the document

- **Others.** Quarto: `#fig-x`, `#tbl-`, `#eq-`, `#sec-` labels referenced as `@fig-x`, with custom types **[memory]**. MyST: `(label)=`, `[](#label)` that fills in "Figure 3" or the title, `{numref}`, templates `[Sec. %s](#label)`; unresolved targets render `??` with a warning (mystmd.org/guide/cross-references). Typst: `<label>`, `@label`, `counter`, `query`. AsciiDoc: `<<id>>`, counters. Need: "see Figure 3", "Equation (2)", a list of figures, a table of contents, numbered headings; the numbers must follow when content moves.
- **CompMD today.** Heading anchors, GitHub's algorithm (§12.3, line 1806: "Every heading has its `anchor`"); `#name` ids on components (§5.1, line 298); ordinary links to `#id`. No counters, no generated reference text, no outline. Searched: "cross-ref", "numbered", "caption" (two hits, both about a figure's caption as alt text, lines 540 and 1456), "table of contents" (none).
- **Why packs can't fill it.** This is the important point. A `compmd` definition is a pure expansion of its params and slots; a host-language component "sees only what the host contract gives it… Not the rest of the document" (§15 rule 1, line 1932). Neither can count the figures before it or list the document's headings. So numbering, a table of contents, a list of figures, a bibliography of cited works and a glossary are all **impossible in a pack today**, whatever its trust short of `host`. One primitive is missing: something document-wide.
- **Fit.** Keep it to the core pack and the expanded tree, with no new syntax:
  1. A signature key, say `numbered: figure`, puts a component's uses in a named counter; its body reads its own number (`md.number`). `figure`, `equation`, `listing` are then ordinary `compmd` definitions.
  2. A core inline component `:ref[Figure 3]{to=harbour-map}`: the processor writes the target's kind and number (or a heading's text) and links to it. **The fallback is the text the author would have typed**, so a plain renderer reads "see Figure 3" exactly as today. A processor MAY warn when the fallback differs from what it computes, which doubles as a stale-number lint for the plain rendering.
  3. Read-only document lists for `each`: `md.outline` (headings: `text`, `anchor`, `depth`) and `md.numbered.<counter>` (label, number, caption text), so a table of contents and a list of figures are `compmd` definitions with no code.
  - Degradation holds: nothing new shows in a plain renderer except fallback text. Sandbox untouched: no component code learns anything about the document; the processor does the counting.
- **Cost and risk.** The real cost is evaluation order. Typst needs a fixpoint (it re-lays-out up to five times) because counters feed layout. CompMD can avoid that with one restriction: numbers and the lists are assigned in a pass **after** expansion, in expanded-tree order, and may be read only where they cannot change the tree's shape before them: `md.number` in the numbered component's own body, `ref`'s output, and `each` over `md.outline` whose output headings are excluded from the outline. That restriction must be specified carefully, with cases for `each`, `if`, examples (their own root, like anchors) and pending components. Additive for 1.x: `ref` and the keys are new names; `ref` as a new core name follows the existing shadowing rule (W112, §6.3 line 420).
- **Verdict: adopt in a 1.x minor.** It is the largest functional gap against Quarto, MyST, Typst and AsciiDoc for technical and scientific writing, it cannot be left to packs, and CompMD's fallback rule gives it a better degradation story than any of them (their `@fig-x` leaks as raw text).
- **Confidence:** high that the spec lacks it and that packs cannot do it; medium on the exact shape (the ordering rule needs a design tested on real documents).

### O-2. The expanded document written back as plain Markdown

- **Others.** Markdoc 0.7.0 (2026-12-03) added a Markdown renderer; Markdoc's Next.js plugin now serves `.md` URLs. Cloudflare's "Markdown for Agents" (2026-02) answers `Accept: text/markdown` at the edge and says coding agents already send it. Quarto 1.9 added `llms-txt` output. Notion and Anytype treat Markdown as an export projection. Need: an agent, a README on GitHub, an email, a search index or pandoc wants the document **with its data filled in**, as Markdown.
- **CompMD today.** Trees serialize as JSON only (§12.4, line 1826). §14 has an informative "Plain text" projection (line 1908) that drops structure and leaves interpolations out. The degradation contract explicitly gives up on generated content: "Output produced by `each`, `if` or `value` from data cannot be readable in a plain renderer, which shows the template once" (§14, line 1887). `docs/pandoc.md` (status: later) plans pandoc JSON from the expanded tree, not Markdown. Searched "as Markdown", "flatten": nothing relevant.
- **Fit.** Specify one more serialization of the expanded tree: CommonMark + GFM text in which `each`, `if`, `value` and interpolations are already expanded (they are, in the expanded tree), a `compmd` component is its body, a host-language component is its fallback (as on paper with `print: fallback`), a rendered code block is its code block, frontmatter is the author's keys without `md`. This is exactly the document "an author who needs plain-renderer readability" would write by hand, produced by the processor. It closes the one hole in the degradation contract: publish `release.md` beside `release.comp.md`, or serve it for `Accept: text/markdown`.
- **Cost and risk.** Small: the expanded tree is already mdast plus a handful of nodes, and the mapping table is the one `docs/pandoc.md` already drafts. Risks: escaping interpolated text so it cannot become Markdown syntax in the output (the same rule §15 already states for HTML, line 1925, now for a Markdown writer; a real injection surface if missed: a data value `[x](javascript:…)` or `![](https://evil/?…)` must come out escaped); and deciding what layout boxes become (nothing: their content in source order, which §9.2 already guarantees is reading order, line 1457). Purely additive; an optional feature in §13.1's table with its own cases.
- **Verdict: adopt in a 1.x minor**, as an optional feature ("markdown output").
- **Confidence:** high.

### O-3. A document that is still arriving (streaming, LLM output)

- **Others.** Comark (MDC's successor) has a `streaming` mode that auto-closes unfinished bold, fences and components "so AI output renders correctly at every frame". Vercel's `remend`/Streamdown completes unterminated emphasis, links and lists before parsing. Thesys OpenUI Lang is a streaming-first DSL whose parser closes open brackets. Generative UI has converged on "a catalog of declared components" (A2UI, json-render) or "sandboxed iframe plus postMessage" (MCP Apps, stable 2026-01). Evidence and Notion both moved in 2026 from JSX-like syntax to declarative tags, driven by LLM authoring.
- **CompMD today.** It is unusually well placed and doesn't say so: every construct is one line (§14 rule 2), an unclosed container is closed at end of file (F004 recovery, §10.3 line 1676), a component not yet available renders its fallback as `componentPending` (§4.5 line 281), signatures are a typed catalog, the sandbox is the iframe model, and `spec/llms.txt` exists. But a prefix of a document is only handled as a **broken** document: F004 for every open container, F011 or F016 for the half-written last line, F002 for a use whose definition fence comes later ("A definition fence MAY appear anywhere at document level", §7 line 465), F014 for paths into frontmatter… which at least always comes first. Searched "streaming", "partial", "incomplete": nothing.
- **Fit.** An optional processing mode, "partial document", stated in a few rules: the text is a prefix; the last line, if it has no line ending, is held back; containers open at the end are closed without F004 and marked (the tree already has `autoClosed`, §12.2 line 1790); an unknown name is pending, not F002, until the document is complete; an unclosed definition fence defines nothing yet. Plus one informative paragraph for hosts that show model output: give the model the signatures (the pack index entries are already that catalog), run packs strict, and keep the reader's per-origin question on. No syntax, no change for complete documents.
- **Cost and risk.** Low for the spec; the mode reuses recovery and pending. One honest limit to state: CommonMark itself is not prefix-stable (a link reference definition or footnote definition later in the text changes earlier nodes), so a renderer re-renders the tail; `origins` (§12.3) already exists to make that cheap.
- **Security note for whoever takes this.** The documented attacks on chat products (EchoLeak, CamoLeak, the 2026 Cowork case) all exfiltrate through an image or link URL that the model was induced to write, and all bypasses were gaps in an allowlist (reference-style links, open redirects on allowed hosts). CompMD's rule that the reader is asked per origin for every image "in Markdown or raw HTML" (§15 line 1964) and that scheme rules cover link references (line 1926) is the right shape. Worth checking in the security review: interpolation may put `md.data` values into a link or image URL's path or query (§8.1 line 904 restricts only the scheme), so a document can aim private host data at an origin the reader allowed for another reason, or at any origin through a link the reader clicks.
- **Verdict: adopt in a 1.x minor** (an optional feature plus an informative section). The market moved here in 2026 and CompMD has the right primitives already.
- **Confidence:** high on the gap; medium on how much to make normative.

### O-4. Comments

- **Others.** HTML comments are Markdown's universal comment and vanish in every plain renderer; Marp and reveal.js build their directives and speaker notes on them for that reason. Obsidian `%%…%%`, Djot and Markdoc `{% … %}`, MDX `{/* */}`, AsciiDoc `//`. Need: notes to self, TODOs, commented-out blocks, instructions to co-authors or to a model, license headers.
- **CompMD today.** Nothing says what an HTML comment is. Raw HTML is parsed as CommonMark says and, for an untrusted document, a processor "sanitizes it with an allowlist like GitHub's… or shows it as text" (§2.3, line 143), which, read literally, lets a processor print an author's comments. And commenting out CompMD is penalised: "a line inside an HTML block that starts with `::` is W116" (§3.2 rule 3, line 208), so `<!--` around three component lines gives three warnings. Searched "HTML comment", "<!--", "comment": no hits.
- **Fit.** Two sentences in §2.3: an HTML comment is never rendered and never shown as text, in any trust setting, and is left out of plain text (§14) and of O-2's output; W116 is not reported inside an HTML comment. No new syntax, perfect degradation, and it is what authors already type.
- **Cost and risk.** Negligible. One security note to add: comments are still in the source and in the parse tree, so they are not a place for secrets, and a host that feeds documents to a model should know comments are a classic prompt-injection hiding place (hidden from the reader, visible to the model).
- **Verdict: adopt in a 1.x minor** (strictly a clarification plus one diagnostic exception).
- **Confidence:** high.

### O-5. Named computed values

- **Others.** Quarto `{{< var >}}` and `{{< meta >}}`, AsciiDoc document attributes, MyST substitutions, Markdoc `$variables`, Typst `#let`, Evidence named queries reused by several charts, Observable's reactive cells. Need: compute something once (the open tasks, this quarter's rows, a formatted total) and use it in several places.
- **CompMD today.** Static values: author frontmatter as `md.doc.<key>` (§2.1). Computed values exist only inside one expression (`cel.bind`, §8.2 line 962) or as a function, which by design "sees nothing else: not `md.doc`, `md.data`, `md.input`" (§7.9, line 834). So a filter over `md.data.sales` by two inputs, used by a chart, a table and a total (the spec's own example, §8.7 lines 1301 to 1304 and §7.4 lines 676 to 677), is written out in full at each use. Components have no outputs other than `set` on a bound input (§7.4, line 673).
- **Fit.** One frontmatter key under `md`, for example `let`, mapping names to expressions, read as `md.let.<name>`: evaluated once per render, in stage 4b, typed by the checker, each may read `md.doc`, `md.data`, `md.input` and earlier or later entries; a cycle is an F error, as F039 is for functions. Pure, bounded as any expression, no new syntax in the body, invisible in a plain renderer. It also gives data documents a place for the "query" half of Evidence's query-then-chart pattern without any executable cell.
- **Cost and risk.** Low. Lexical scope as for `md.data` (a pack's are its own). The F031 rule must extend: a `from` may not interpolate a `let` value, or data would flow from one source to another.
- **Verdict: adopt in a 1.x minor.**
- **Confidence:** high on the gap; high on fit.

### O-6. Data-driven table rows

- **Others.** Pandoc pipe and grid tables with captions, Quarto's list tables (1.9), MyST and rST `list-table` and `csv-table`, AsciiDoc tables from CSV with spans, Evidence and Observable data tables. Need: a table from data, the most common data-driven block there is.
- **CompMD today.** "A GFM table is one block, so `each` cannot produce table rows. Data tables come from a component (for example a pack's `:: table …`)" (§8.3, line 1095). The core pack has no table component (§9), so a data table always needs a host-language pack, renders as a fallback sentence where that pack can't run (PDF, terminal, plain renderers), and can't hold links or inline components per cell without template slots.
- **Fit.** A fourth join mode. `each`'s `join` already merges iterations by shape (`list`, `inline`; §8.3 line 1060). `join=table`: each iteration's default slot is one GFM table with a header and one body row; the result is one table, the header taken once. The source is a real one-row table, so a plain renderer shows a proper table with the template row (`| {{p.name}} | {{p.role}} |`), which is the best degradation any format here has for a data table, and every cell takes inline Markdown and inline components. F025 already covers a wrong shape.
- **Cost and risk.** Low; alignment and column count come from the template. Empty data: the header alone, or the `empty` slot. Cell spans and block content in cells stay out (see Rejected).
- **Verdict: adopt in a 1.x minor.**
- **Confidence:** high.

### O-7. A document's body used in another document

- **Others.** Quarto `{{< include _file.qmd >}}`, MyST `{include}` and `{embed}`, AsciiDoc `include::file[tag=…,lines=…]`, Markdoc partials, Obsidian `![[note#heading]]`, Notion synced blocks. Need: single-source a paragraph, a legal notice, install steps.
- **CompMD today.** Reuse goes through a definition: wrap the text in a `compmd` fence in a shared file, export it, import it, invoke it as a leaf. That works and has clean scoping ("Scope is lexical", §6.3 line 423). What is missing: (a) the shared text must live inside a code fence, so the shared file itself reads as code on GitHub rather than as the prose it is; (b) a plain `.md` or `.comp.md` file's body can't be used as it is; a `.comp.md` data import "contributes its author's frontmatter keys only" (§8.6, line 1168).
- **Fit.** Let an import name a document's body as a component: for example `- from: ./install.comp.md` with `body: install-steps`, then `:: install-steps[Install steps: see install.comp.md]`. The body is "a document of its own" exactly as a definition's is; relative headings (§7.2 line 543) already solve the heading-level problem every include mechanism has. The fallback is a sentence, ideally with a link, so a plain renderer points at the file. Parts of a file (a heading's section, tagged regions) should wait.
- **Cost and risk.** Low to medium: F020 cycles apply; the included body's own definitions and frontmatter stay its own; trust is unchanged (no code runs). Security: paths already can't leave the root (§8.6 line 1199), which is the include-path class of bug Pandoc, Asciidoctor and Docutils all document.
- **Verdict: adopt in a 1.x minor**, whole body only. Code-from-file with line ranges is **leave to packs**: a strict component can already receive the file through a `file` param (§7.3) and draw it.
- **Confidence:** medium-high.

### O-8. Signatures for the components every framework has

- **Others.** Tabs ship in 10 of 11 documentation frameworks by the project's own count (`docs/first-components.md`). Quarto `.panel-tabset`, MyST tabs/cards/grids/dropdowns, Docusaurus and VitePress containers, Notion `<toggle>` and `<columns>`, Obsidian foldable callouts.
- **CompMD today.** Alerts are base syntax (§2.3). Layout (`box`, `stack`, `row`, `grid`) is core. Tabs, a collapsible and steps were **considered and deliberately kept out of the spec**: `docs/first-components.md` decision 6, "The basics are built in, not in the spec: `tabs`, `foldable` and `steps` are a pack the sandbox ships". The spec's own rule then applies: names from a processor's ambient packs "are not portable: another processor reports F002" (§6.3, line 425).
- **Fit.** Keep the decision that the processor doesn't implement them, but make the **names and signatures** portable: a companion "standard components" document (as the registry companion is), giving the signature fences of `tabs`/`tab`, `foldable`, `steps`, `figure` and, after O-1, `toc`. A processor that draws them does; one that doesn't still validates them and renders the fallback (their slots), with W102-style reporting instead of F002. This is the mechanism §7.1 already has for "components the host implements". Without it, the first two independent hosts will ship two `tabs` with different params, which is exactly the dialect split generic directives suffered (Docusaurus `:::note[Title]`, VitePress `::: danger STOP`, markdown-it-container).
- **Cost and risk.** Editorial; the risk is freezing a signature too early, which a 0.x companion version avoids.
- **Verdict: consider for a 1.x minor** (a companion, signatures normative, drawing informative). It reverses part of a recorded decision, so it is the maintainer's call.
- **Confidence:** medium.

### O-9. A complete grammar, and the conformance set as a product

- **Others' lessons.** CommonMark: prose plus 652 numbered examples anyone can run, a parsing-strategy appendix, many implementations, and still no 1.0 after a decade (latest 0.31.2, 2024-01; six issues open). Djot: designed so it parses "in linear time, with no backtracking", seven implementations, yet no formal grammar. Markdoc: a peg.js grammar for its tag syntax. MyST: a JSON Schema and a test file, both "may change without notice". AsciiDoc: grammar and TCK planned, none ratified after almost six years. Quarto 2 is a rewrite motivated by "long-running parsing problems" and poor error locations in an implementation-defined language.
- **CompMD today.** Ahead of all of them in method: ABNF for the line forms and params (§3.1), recognition rules (§3.2), a JSON Schema for both trees (§12.4), a conformance set where every MUST, code, section and spec example has a case (§13.2), positions and diagnostics compared. Gaps, all editorial:
  - The ABNF is "ABNF-style" (§1, line 24) and partial. Not in it: interpolation (prose only, §8.1 "Form", line 879), the definition and signature fence info string (`component=`, `function=`, `signature`, `runtime=`, the trailing param list: prose in §7), a code block's info-string param list (§3, line 158), frontmatter delimiters, wiki links, the `from` string's parts, the gradient grammar's exact tokens. `cel-expression` points at cel.dev without naming a version of the CEL language definition (the profile lists functions, §8.2, but not which grammar revision).
  - No statement of parsing cost. Djot's and RE2's promise ("time linear in the text", which §8.2 line 960 does cite for patterns) is not made for the CompMD line forms, though "recognizable from its own line, without lookahead" (§3, line 147) nearly implies it.
  - The conformance set lives in the repository; there is no versioned, standalone artifact with a runner protocol (what the case files are is specified, how a foreign implementation plugs in and reports is not), and no second implementation has exercised it.
- **Fit.** (a) A normative appendix with the whole surface syntax in RFC 5234 ABNF, also shipped as a file; pin the CEL grammar by version. (b) One sentence of complexity guarantee for stage 1. (c) Publish the conformance set per spec revision as its own package with a documented runner contract, and name "a second parser passes it" as a goal. The tree-sitter, Lezer and TextMate grammars in `comp-markdown/compmd-grammars` are evidence the syntax is regular enough; they are not a substitute, since their test set is separate from the conformance set.
- **Cost and risk.** Editorial only; no document changes meaning. The risk is the appendix and the prose disagreeing, which is what a case per rule is for.
- **Verdict: adopt in a 1.x minor** (it changes no document).
- **Confidence:** high on the gaps listed; I did not read the conformance README, so the runner-contract point is medium.

### O-10. Accessibility checks on plain Markdown

- **Others.** Quarto runs axe-core on HTML output (bundled offline in 1.10, with a WCAG level option) and validates PDF/UA with veraPDF (1.9). Typst tags PDFs by default (0.14) and has opt-in PDF/UA-1. EPUB Accessibility 1.1 is a W3C Recommendation.
- **CompMD today.** Strong on its own constructs: fallback text as the text alternative (W101, §7.4 "Accessible text" line 668), contrast (W126), source order is output order (§9.2 line 1457), `lang`/`dir` everywhere, hidden blocks hidden from assistive technology (line 1474). Nothing for the Markdown underneath: an image with empty alt text, a skipped heading level, a link with no text, a table without a header are all silent. Searched "without alt", "empty alt", "heading level": no diagnostic.
- **Fit.** Three or four W codes at stage 1 (image without alt outside an image box with a caption; heading level skipped, checked on the expanded tree since relative headings shift levels; empty link text). Warnings never fail strict mode (§10.1), so this is additive. Tagged PDF and PDF/UA are a processor's business and belong in the informative printing text at most.
- **Cost and risk.** Low. Noise is the risk: decorative images need an explicit way to say so (`![](x.png)` is the HTML convention for decorative; so warn only where the image is the block's only content, or offer a per-code off switch, which §10 does not have today: there is no way for a document or configuration to silence a W code, itself worth a sentence).
- **Verdict: adopt in a 1.x minor.**
- **Confidence:** high.

### O-11. Machine-readable schemas for what authors and pack authors type

- **Others.** Quarto ships YAML schemas for completion and validation; MyST validates its frontmatter; Astro content collections and the YAML language server's `$schema` modeline are common practice **[unverified today]**; Markdoc 0.2 CLI has `markdoc schema`.
- **CompMD today.** JSON Schemas exist for the trees (§12.4) and the index files (`spec/schemas/index-v1/`). None for the `md` frontmatter key (§2.1's table, §6.1, §6.2, §8.6, §8.7, §9.4), for a signature's YAML (§7.3), for `package.json`'s `compmd` field (companion §2), or for the diagnostics JSON (§10.5). Those are the four things a generic YAML or JSON editor, a CI check or a third-party tool would validate without running a CompMD processor.
- **Fit.** Publish the four schemas with the spec, versioned with it, and register them where editors look (SchemaStore). The spec text stays normative.
- **Cost and risk.** Low; drift between schema and prose, caught by validating every conformance case's frontmatter against the schema.
- **Verdict: adopt in a 1.x minor** (tooling artifacts, no language change).
- **Confidence:** high.

### O-12. Page breaks; slides

- **Others.** Marp and reveal.js: `---` or a regex separates slides, directives ride in HTML comments. Slidev: per-slide frontmatter and `::right::` slots (degrades poorly). Quarto: headings as slide breaks, `{.fragment}` **[unverified today]**. CSS paged media through Vivliostyle, WeasyPrint, Paged.js. Pandoc `\newpage` **[unverified]**.
- **CompMD today.** Printing is informative (§14, line 1906): a component prints drawn or as its fallback. Breaks are a design decision outside the spec: "Breaks fall between blocks, not through them" (`docs/printing.md`, decision 4). An author cannot ask for a page break; searched "page break": none. No slide concept.
- **Fit.** `break-before` and `break-after` as common params with a tiny value set (`auto`, `page`, `avoid`), and `break-inside=avoid`. They are CSS property names, which is the naming rule of §9 ("A param that sets one CSS property is named after that property", line 1339); they are no-ops on screen and invisible in a plain renderer. Slides: a deck is a container whose items are slides, which a host-language pack can build today from slot items (§7.4 line 657), so no spec work; a "slide" output mode is a processor feature.
- **Cost and risk.** Very low for breaks. Running headers, footers and page numbers are a larger design (they need O-1's counters) and belong to 2.0 or to processors.
- **Verdict: adopt the break params in a 1.x minor; slides leave to packs.**
- **Confidence:** high.

### O-13. Styling a run of text; ids on plain blocks

- **Others.** Pandoc bracketed spans `[text]{.class}` and `# H {#id}`, Djot attributes on anything, MDC `[World]{.class}`, kramdown `{: #id}`, markdown-it-attrs (which by default lets a document set any attribute, `onload` included). All show as literal `{…}` on GitHub.
- **CompMD today.** Classes, ids and style params exist on components only (§5.1). For a block, the answer is to wrap it: `::: box {#install}` around the heading, two extra lines, degrades cleanly. For a run of text there is **no core answer**: `box` is a container; the spec's example for highlighted text is "a component, for example in an ambient pack: `:mark[text]`" (§2.3, line 142), which is not portable. The expanded tree does have an inline `box` (§12.3, line 1794), but only as what an inline `compmd` invocation becomes; the spec does not say whether an author may write `:box[text]{color=accent}`.
- **Fit.** Say that `box` may be invoked inline (or add a core `span`) taking the type params, `class`, `id`, `lang` and `dir`: `:box[prix fixe]{lang=fr}` is the accessibility case (a foreign phrase inside a sentence has no markup today), and it degrades to its text. Do **not** add trailing `{#id .class}` on headings and paragraphs: it leaks into every plain renderer, changes GitHub's heading anchors, and CompMD's "every construct is one line that a plain renderer shows at most once" rule is cleaner without it.
- **Cost and risk.** Low; the closed vocabulary (§9.4 line 1559) means no raw attribute can pass.
- **Verdict: adopt inline `box` in a 1.x minor; reject attribute syntax on plain elements.**
- **Confidence:** medium-high (the inline-`box` silence should be confirmed against the conformance cases).

### O-14. Text in params that people read

- **Others.** Sphinx extracts one gettext message per doctree element and warns when a translation's references differ; Crowdin and Docusaurus work on Markdown files **[unverified today]**; Quarto 1.10 exposes localized strings to templates.
- **CompMD today.** Good locale machinery: `md.lang`, `md.dir`, CLDR formatting, `md.plural` with categories (§8.2), `lang` on any box, `context.lang` for components. Translation of a document works file-per-language like any Markdown. One gap: prose inside params. `title="Setup"` is a `string` like `icon=rocket`'s neighbours, so an extraction tool, a spell checker, the plain-text projection ("leaves out… component lines", §14 line 1908) and a search index can't tell reader-facing text from identifiers. A card's title is in no search index built from §14's plain text.
- **Fit.** A declaration type `text` (a `string` to every operator, as `date` is, §8.2 line 953) meaning "people read this": included in plain text and O-2's output, offered to translation and spelling tools. Additive; existing `string` params are unaffected.
- **Cost and risk.** Low. Pack authors must opt in, so coverage grows slowly.
- **Verdict: consider for a 1.x minor.**
- **Confidence:** medium.

### O-15. Provenance of packs; integrity of data

- **Others.** npm trusted publishing (OIDC) is generally available since 2025-07 and classic tokens were revoked 2025-12; provenance attestations tie a version to a repository and workflow **[automatic attestation under trusted publishing unverified]**; Sigstore's Cosign 3 bundles. For documents: Jupyter's signature is a per-user local digest, not an author signature; C2PA has a structured-text embedding for Markdown (in comments) that is new and thinly implemented; no frontmatter signing convention exists anywhere.
- **CompMD today.** Pack integrity is solid: SRI pinning on imports (§6.1 line 363, F035), tarball checked against the registry's hash (companion §3). An index entry records `integrity`, `published`, `repository` (companion §6.4) but nothing about **who built it from what**. Data imports have no `integrity` (§8.6's table), so a pinned document's remote data can change under it. Documents are unsigned.
- **Fit.** (a) Index entry gains an optional `provenance` (the attested repository and workflow, read from the registry, never trusted from `package.json`), so a host's allow policy (§6.4 line 442) can say "packs built from these repositories" instead of listing versions. (b) Optional `integrity` on a data entry, F035 on mismatch, for documents that must not change. (c) Document signing: not needed for safety here, since a document can never raise trust (§15 line 1914); that is precisely what Jupyter's signature exists to compensate for.
- **Cost and risk.** Low; (a) depends on registry APIs that differ between npm and mirrors, so it must be optional.
- **Verdict: (a) and (b) consider for a 1.x minor; (c) reject for the spec, leave to hosts.**
- **Confidence:** medium (npm attestation details not verified today).

### O-16. A custom-element binding

- **Others.** Custom elements are the web's own component contract; Eleventy WebC uses HTML as the component syntax with `<slot>`; the HTML Sanitizer API (Firefox 148, Chrome 146; not Safari) removes custom elements by default, and GitHub strips them, so they are not usable as *document syntax* for untrusted content.
- **CompMD today.** Bindings for plain JavaScript, React and Svelte 5; "others (Vue) come in minor versions" (§7, line 462). The spec twice explains itself by analogy with custom elements (lines 464, 1449) but has no binding for them.
- **Fit.** A fourth binding: a pack's module exports a custom element class; params become properties, named slots become light-DOM children with `slot=`, the default slot is the children, `update` sets properties. It makes the large existing stock of web components usable as packs without wrapper code, and is framework-neutral, which suits a format that "doesn't depend on any application". As document syntax (raw `<my-element>`), **reject**: HTML is opaque to CompMD by design (§2.3) and stripped everywhere else.
- **Cost and risk.** Medium-low: registry-global element names inside a shared sandbox need a naming rule; `set`, `fail`, `busy` need a property or event convention. The plain binding can already wrap one, so the value is convenience and reach, not capability.
- **Verdict: consider for a 1.x minor.**
- **Confidence:** medium.

### O-17. What a slot may hold

- **Others.** Markdoc schemas declare a tag's allowed `children`; `markdoc check` validates documents against them.
- **CompMD today.** The child says where it belongs (`parent`, W129; §7.3 line 600). The parent cannot say what it takes: `tabs` can't require `tab` items, `steps` can't require an ordered list (its design relies on wrapping one), so a wrong body is found only by the component at render, if at all.
- **Fit.** A slot option, e.g. `slots: {default: {accepts: [tab]}}` or a block kind (`list`), giving a W at validation and better completion in editors.
- **Cost and risk.** Low; warnings only.
- **Verdict: consider for a 1.x minor.**
- **Confidence:** medium.

### O-18. Standardization housekeeping and governance

- **Others.** RFC 7763's template has an optional "Fragment Identifiers" field; updates to a registration go through IETF Review and the identifier is permanent. MyST has an enhancement-proposal process (two MEPs accepted, a steering council). AsciiDoc has a working group. CommonMark and Djot show the cost of having neither a 1.0 nor a process.
- **CompMD today.** A clear versioning rule (§1 line 20, §2.2), a changelog, a compatibility promise (`docs/compatibility.md`), a single author. Stale text: §2's table still says "to be registered… when version 1 is published" (line 63) while the registry lists `compmd` since 2026-12-16. The spec defines fragment semantics precisely (heading anchors, line 1806; `#name` ids; text fragments, line 141) but nowhere states them as *the media type's fragment identifiers*, which is what the registration field is for. No public process for proposing a change exists in the spec; AGENTS.md says "Spec changes… need the maintainer's go".
- **Fit.** Fix line 63; add a short "Fragment identifiers" paragraph the registration can cite; write down a light proposal process (an issue template with the fields this review uses: need, degradation, security, compatibility, cases) so outside contributors and a second implementer know how the spec moves.
- **Verdict: adopt now** (editorial).
- **Confidence:** high (the registry was read on 2026-12-18 through a summarising fetch; re-check the entry before editing).

### O-19. Well-known author keys (informative)

- **Others.** MyST frontmatter: authors with ORCID, affiliations with ROR, CRediT roles, SPDX license, DOI, funding, validated. Pandoc metadata: `title`, `author`, `date`, `lang`. Quarto maps metadata into HTML meta tags and citation metadata **[memory]**.
- **CompMD today.** "Every other key belongs to the author" (§2.1 line 71): a strong, simple rule. But hosts that write HTML need a title and a description, `docs/pandoc.md` already maps `title`, `author`, `date`, and interpolation already privileges one shape: "map with a string `name`… reads as its name" (§8.1 line 900).
- **Fit.** An informative table of keys a host MAY read when present (`title`, `description`, `author` or `authors` as strings or `{name, url}` maps, `date`, `license` as SPDX, `keywords`), with their Dublin Core and schema.org equivalents. Nothing becomes reserved; a document without them is unaffected.
- **Verdict: consider** (informative, 1.x). Low value alone; it prevents hosts from inventing five spellings.
- **Confidence:** medium (per-format metadata mappings were not verified today).

### Considered and rejected

| Idea | Who has it | Why not for CompMD |
|---|---|---|
| Expressions in prose (`{expr}`, `${}`) | MDX, Observable, old Evidence | `:value[fallback]{of=(…)}` (§8.4) is wordier but shows a real value in a plain renderer and keeps "computation happens only in expressions on component lines" (§8.2). MDX's first troubleshooting item is unescaped `{` and `<`. Keep. |
| JSX or XML tags as component syntax | MDX, Notion v2 | Raw HTML is stripped or dropped by plain renderers; breaks rule 1 of §14. Evidence left this syntax in 2026. |
| Citation syntax `[@key]` and CSL in the spec | Pandoc, Quarto, MyST | Leaks as raw text; needs a CSL engine in every processor. After O-1, `:cite[Le Guin 1974]{key=leguin74}` and a `bibliography` over a CSL-JSON data import are a pack. **Leave to packs, after O-1.** |
| Inline footnotes `^[…]`, sidenotes | Pandoc, Obsidian | Pandoc 3.8.3 already had a collision with superscripts. GFM footnotes are base syntax; where a note is drawn is a theme's choice. |
| Embeds `![[note#heading]]`, block ids `^id` | Obsidian, Logseq | Leak as text; no spec to follow. O-7 and `#id` on a box cover the need. Wiki links are already opt-in (§2.3). |
| Cell spans, block content in cells, grid tables | Pandoc, AsciiDoc, rST | Grid tables don't render on GitHub; a table with spans is a component. O-6 covers the common case. |
| Executable code cells, stored outputs | Jupyter, Quarto, Observable, marimo | Arbitrary code on open is what CompMD's model exists to avoid; marimo and Jupyter both need a trust step. Data imports, inputs, CEL, O-5 and code renderers cover documents; notebooks are another product. A cheap related tool idea (not spec): a formatter option that rewrites `value` fallbacks with the current value, so the plain rendering stays fresh. |
| Conditional content by output format (`when-format`) | Quarto, AsciiDoc `ifdef` | §8.5 forbids reader context by design ("no viewer identity, device or locale detection"). `show`/`hide`, `print: fallback` and inputs cover the legitimate cases. |
| A keyed `each` | Svelte, Evidence | Already foreseen: "A minor version may add a key naming each record" (§8.3 line 1056). Not a missed opportunity. |
| A second concrete syntax or a lock file | — | §6.1 line 376 already leaves lock files to processors; nothing to add. |

## 3. Where CompMD is ahead

- **Against MDX.** Documents are data, not programs: no code runs from a document outside a sandbox, where MDX's own docs say untrusted MDX is unsafe. Plain Markdown stays Markdown (MDX turns off indented code, autolinks and HTML). No `{`/`<` escaping trap; errors recover instead of being fatal. A spec and a conformance set exist; MDX has neither.
- **Against Markdoc.** Components can come from documents and third-party packs, sandboxed, not only from the host's build. Typed signatures travel with the pack. Tags degrade to one line with readable fallback, where `{% %}` leaks. Layout, data imports, inputs and a full expression language are specified. (Markdoc is ahead on a Markdown renderer and a schema CLI: O-2, O-11.)
- **Against MDC/Comark and generic directives.** Named closers instead of colon counting (the documented pain: "outer containers use more colons", slot markers that must align); recognition rules that settle `:` in prose (§3.2 rule 4); a diagnostic for every malformed line (F016) instead of silent text; a formal registration. (Comark is ahead on streaming: O-3.)
- **Against Djot.** Stays a CommonMark superset, so existing Markdown and GitHub rendering keep working; Djot is neither. A conformance set with expected trees and diagnostics.
- **Against MyST, Quarto, Pandoc.** A security model at all: their extensions are trusted build-time code, and Pandoc's `--sandbox` excludes filters. A degradation contract that is tested; their roles, shortcodes, citations and grid tables leak or break. A finished, versioned spec where MyST's "may change without notice". Reactive inputs without a kernel. (They are well ahead on scholarly features: O-1, O-7, citations.)
- **Against AsciiDoc and reStructuredText.** Markdown-compatible; per-pack trust levels and per-origin reader consent instead of four global safe modes or two switches; paths that can't leave their root by rule, where their include and image paths are a recurring CVE class.
- **Against Typst.** A written security model (Typst's forum is still asking for one); HTML as a first-class output (Typst's is feature-flagged in 0.15); Markdown readability. (Typst is ahead on counters, `query` and paged output: O-1, O-12.)
- **Against Obsidian, Notion, Coda.** An open spec with a version marker in every document, where Obsidian Bases broke its file format in a point release, Notion replaced its Markdown dialect within a year, and Evidence needed a migration tool. Data views (`each`, template slots, host objects with typed fields, §8.6) are expressed in the document, not only in an application's database.
- **Against GitHub's own extensions.** Uses them as its base (alerts, math, mermaid fences), specifies the math rule GitHub leaves undefined, and generalises "a fence drawn by its language" into code renderers any pack can provide.
- **Against Jupyter, Observable, marimo, Evidence.** Opening a document never runs untrusted code with the reader's access; rendering is a pure function of declared inputs (§8.5), so it is reproducible and cacheable; no kernel. Remote data needs the reader's or host's consent per origin.
- **Against Web Components as an extension model.** Survives sanitizers (custom elements don't), has typed signatures, fallbacks, and a contract for slots, files, inputs, colour scheme and print that custom elements leave to each author.
- **Against the generative-UI formats (A2UI, json-render, MCP Apps).** One format gives both of the patterns they converged on, a typed component catalog and a sandboxed frame, and is also a readable document.
- **Method.** Diagnostics with codes, positions, recovery rules, a machine format mapped to LSP and suggested fixes (§10); a staged processing model that lets editors parse without imports (§11); limits stated as numbers (§8.5, §8.2). None of the compared formats specifies these.

## 4. Sources

All accessed 2026-12-18. Most were read through a summarising fetch; re-check wording before quoting. Statements tagged [memory] or [unverified] in the text are not backed by a page read that day.

Component formats
- MDX: https://mdxjs.com/docs/getting-started/ · https://mdxjs.com/docs/what-is-mdx/ · https://mdxjs.com/docs/troubleshooting-mdx/ · https://github.com/micromark/micromark-extension-mdx-jsx · https://github.com/mdx-js/mdx-analyzer · https://api.github.com/repos/mdx-js/mdx/releases
- Markdoc: https://markdoc.dev/docs/syntax · https://markdoc.dev/docs/overview · https://markdoc.dev/docs/faq · https://api.github.com/repos/markdoc/markdoc/releases · https://github.com/markdoc/markdoc
- MDC and Comark: https://content.nuxt.com/docs/files/markdown · https://github.com/nuxt-content/mdc · https://github.com/comarkdown/comark · https://comark.dev/ · https://registry.npmjs.org/comark · https://mdcspec.dev/spec/v0.1
- Generic directives: https://talk.commonmark.org/t/generic-directives-plugins-syntax/444 · https://github.com/micromark/micromark-extension-directive · https://github.com/remarkjs/remark-directive · https://github.com/markdown-it/markdown-it-container · https://docusaurus.io/docs/markdown-features/admonitions · https://vitepress.dev/guide/markdown
- Djot: https://github.com/jgm/djot · https://raw.githubusercontent.com/jgm/djot/main/doc/syntax.md · https://registry.npmjs.org/@djot/djot
- Attribute syntaxes: https://pandoc.org/MANUAL.html · https://kramdown.gettalong.org/syntax.html · https://github.com/arve0/markdown-it-attrs · https://michelf.ca/projects/php-markdown/extra/
- Web components and sanitizers: https://github.github.com/gfm/ · https://github.com/gjtorikian/html-pipeline/blob/main/lib/html_pipeline/sanitization_filter.rb · https://developer.mozilla.org/en-US/docs/Web/API/HTML_Sanitizer_API · https://developer.mozilla.org/en-US/docs/Web/API/HTML_Sanitizer_API/Default_sanitizer_configuration · https://web.dev/articles/sanitizer · https://hacks.mozilla.org/2026/02/goodbye-innerhtml-hello-sethtml-stronger-xss-protection-in-firefox-148/ · https://www.11ty.dev/docs/languages/webc/

Standards and governance
- https://spec.commonmark.org/ · https://spec.commonmark.org/0.31.2/ · https://talk.commonmark.org/t/issues-we-must-resolve-before-1-0-release-6-remaining/1287 · https://www.rfc-editor.org/rfc/rfc7763.txt · https://www.rfc-editor.org/rfc/rfc7764.txt · https://www.iana.org/assignments/markdown-variants/markdown-variants.xhtml

Publishing formats
- MyST: https://jupyterbook.org/releases/mystmd · https://mystmd.org/spec · https://mystmd.org/guide/plugins · https://mystmd.org/guide/cross-references · https://mystmd.org/guide/frontmatter · https://mep.mystmd.org/overview · https://www.npmjs.com/package/myst-spec
- Quarto and Pandoc: https://github.com/jgm/pandoc/releases · https://pandoc.org/MANUAL.html · https://opensource.posit.co/blog/2026-08-03_quarto-1-10/ · https://quarto.org/docs/download/changelog/1.9/index.html · https://quarto.org/docs/blog/posts/2026-04-06-whats-next-quarto-2 · https://quarto.org/docs/blog/posts/2026-05-05-quarto-2-parsing/ · https://quarto.org/docs/extensions/managing.html
- AsciiDoc: https://docs.asciidoctor.org/asciidoctor/latest/safe-modes/ · https://projects.eclipse.org/projects/asciidoc.asciidoc-lang · https://gitlab.eclipse.org/eclipse/asciidoc-lang/asciidoc-lang · https://asciidoc.org/
- reStructuredText: https://docutils.sourceforge.io/docs/howto/security.html · https://www.sphinx-doc.org/en/master/usage/advanced/intl.html
- Typst: https://typst.app/docs/changelog/0.15.0/ · https://typst.app/docs/changelog/0.15.1/ · https://typst.app/docs/changelog/0.14.0/ · https://typst.app/docs/reference/foundations/plugin/ · https://forum.typst.app/t/typst-documentation-should-mention-security-model/8521 · https://forum.typst.app/t/compiler-and-html-security/7382
- Accessibility and paged output: https://www.w3.org/TR/epub-a11y-11/ · https://github.com/pagedjs/pagedjs/

Notes, slides, databases, data documents
- Obsidian and Logseq: https://obsidian.md/help/obsidian-flavored-markdown · https://obsidian.md/help/bases/syntax · https://obsidian.md/changelog/2025-06-05-desktop-v1.9.2/ · https://jsoncanvas.org/spec/1.0/ · https://discuss.logseq.com/t/whats-new-with-logseq-db-may-16th-2026/35020
- GitHub: https://github.blog/changelog/2023-12-14-new-markdown-extension-alerts-provide-distinctive-styling-for-significant-content/ · https://github.blog/changelog/2022-06-28-fenced-block-syntax-for-mathematical-expressions/ · https://raw.githubusercontent.com/github/markup/master/README.md
- Slides: https://marpit.marp.app/directives · https://sli.dev/llms-full.txt · https://revealjs.com/markdown
- Notion and others: https://developers.notion.com/guides/data-apis/notion-flavored-markdown.md · https://developers.notion.com/guides/data-apis/migrate-to-notion-flavored-markdown.md · https://help.coda.io/en/articles/7027472-import-markdown-files-into-coda · https://doc.anytype.io/anytype-docs/basics/import-export
- Data documents: https://github.com/observablehq/framework/releases · https://observablehq.com/notebook-kit/ · https://evidence.dev/blog/evidence-core · https://docs.evidence.dev/core-concepts/markdown.md · https://jupyter-notebook.readthedocs.io/en/v6.5.2/security.html · https://myst-nb.readthedocs.io/en/latest/authoring/text-notebooks.html · https://docs.marimo.io/security/ · https://hexdocs.pm/livebook/readme.md

Agents, streaming, provenance, tooling
- https://ahrefs.com/blog/llmstxt-study/ · https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents · https://developers.cloudflare.com/changelog/post/2026-02-12-markdown-for-agents/ · https://vercel.com/changelog/new-npm-package-for-automatic-recovery-of-broken-streaming-markdown · https://streamdown.ai/docs/termination · https://modelcontextprotocol.io/seps/1865-mcp-apps-interactive-user-interfaces-for-mcp · https://developers.googleblog.com/a2ui-v0-9-generative-ui/ · https://thenewstack.io/vercels-json-render-a-step-toward-generative-ui/ · https://raw.githubusercontent.com/thesysdev/openui/main/README.md
- Exfiltration through Markdown: https://arxiv.org/html/2509.10540v1 · https://simonwillison.net/2025/Jun/11/echoleak/ · https://www.legitsecurity.com/blog/camoleak-critical-github-copilot-vulnerability-leaks-private-source-code · https://checkmarx.com/zero-post/exploiting-markdown-injection-in-ai-agents-microsoft-copilot-chat-and-google-gemini/
- Provenance: https://docs.rs/c2pa-unstructured-text · https://docs.rs/crate/c2pa-structured-text/0.1.1 · https://github.blog/changelog/2025-07-31-npm-trusted-publishing-with-oidc-is-generally-available/ · https://docs.npmjs.com/trusted-publishers · https://blog.sigstore.dev/cosign-3-0-available/
- Tooling: https://github.com/artempyanykh/marksman · https://github.com/Myriad-Dreamin/tinymist · https://github.com/prettier/prettier/issues/12209 · https://github.com/sembr/specification · https://github.com/portabletext/portabletext

Not verified on the web that day, and so not relied on for any verdict: Quarto revealjs syntax; Observable Framework's syntax details and release dates; Dataview; Logseq block-reference syntax; dprint, mdformat, markdownlint, Vale; the YAML language server's `$schema` modeline; Astro content collections; per-format Dublin Core and schema.org mappings; PDF/UA-2; po4a, Crowdin and Docusaurus i18n; whether npm attaches provenance automatically under trusted publishing; github.com's exact production sanitizer list. Three Docutils CVE ids returned by one search looked malformed and are left out.
