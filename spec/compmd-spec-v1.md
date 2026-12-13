<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../branding/compmd-dark.svg">
  <img src="../branding/compmd-light.svg" alt="CompMD" width="220">
</picture>

# CompMD Specification v1 (draft)

CompMD (Component Markdown) is a Markdown flavor that adds components, containers, slots and CSS-like layout to CommonMark + GFM, while staying readable in any plain Markdown renderer.

**Version 1.0-draft.33. Last changed 2026-12-11.** Every change is listed in the [changelog](CHANGELOG.md).

**Author:** Hakan Serce.

**Website:** [compmd.dev](https://compmd.dev), with this spec as a page and a playground to try CompMD in.

## 1. Status and conventions

This is a working draft of CompMD version 1. It specifies document format only; parser and renderer implementations are out of scope.

**Its versions.** The spec is versioned on its own, apart from any implementation's: `MAJOR.MINOR`, as a document's `md.version` is (section 2.1), where a minor version only adds and a breaking change is a new major version. On the way to a version, each revision is a draft, `1.0-draft.N`, with N going up by one with each revision; the changelog lists the revisions, each with its date, and the changes not in one yet under "Unreleased". A revision is tagged `spec-v1.0-draft.N` in the repository, and a release `spec-v1.0`. Its companion, [*CompMD packs on a registry*](compmd-registry-v1.md), shares its versions. An implementation states the version of the spec it implements, such as `1.0-draft.13`.

- The key words MUST, MUST NOT, SHOULD and MAY are used as in RFC 2119.
- Terms are defined where they are introduced, and listed in section 1.1.
- Grammar uses ABNF-style notation: `SP` is one space, `EOL` is end of line, `"x"` is a literal, `[ ]` is optional, `*` is zero or more.
- "Line" means a source line after CommonMark tab expansion; a component line MAY be indented up to 3 spaces, as CommonMark fences are.

### 1.1 Terms

- **Binding.** The host contract mapped to one framework: plain JavaScript, React and Svelte 5 in version 1 ([section 7.6](#76-bindings)).
- **Box.** The rectangle a block is laid out in. Every component invocation that is a block has one *outer box* ([section 9.2](#92-common-params)): a host-language component's `target`, or the box holding a `compmd` component's body. A `display=contents` component has none.
- **Breakpoint.** One of the widths `sm` (480 px), `md` (768 px) and `lg` (1024 px). A param with a breakpoint prefix, such as `md:gap=l`, applies from that width up, measured on the block's nearest box ([section 9.3](#93-breakpoints)).
- **Built-in.** A component defined by this spec, in the `@compmd/core` pack ([section 9](#9-built-ins-the-compmdcore-pack)).
- **Code renderer.** A leaf whose signature also names a language with `renders`, so it renders the code blocks of that language, the block's text as its `code` param ([section 7.7](#77-code-renderers)).
- **Component.** A named, reusable piece of content invoked from a document: a container, a leaf or an inline component ([section 4](#4-containers-leaves-inline-components-and-slots)), defined in CompMD or in a host language ([section 7](#7-defining-components)).
- **CompMD processor.** Any tool that parses CompMD: a renderer, a linter, a formatter. Section 13 defines what conforming parsers and processors implement ([section 13](#13-conformance)).
- **Container.** A component written as `::: name` … `::: /name`, with a body ([section 4.1](#41-containers)). The box a block's breakpoints follow is its *nearest box*, not a container.
- **Expanded tree.** The result of stage 4b: the document's content, with definitions, `if`, `each`, `value` and interpolations replaced by what they produce ([section 12.3](#123-the-expanded-tree)).
- **Fallback.** What shows in place of a component that can't be rendered: a leaf's or inline component's text in `[…]`, a container's slots as plain Markdown ([section 4.5](#45-fallback-rendering)).
- **Host contract.** How a processor that renders HTML runs a host-language component, whatever its framework: `mount`, `update` and `destroy` ([section 7.4](#74-the-host-contract)).
- **Host language.** A programming language a component can be defined in, other than CompMD: `js`, `ts`, `jsx`, `tsx` and `svelte` in version 1 ([section 7](#7-defining-components)).
- **Input.** A typed value the reader can change, declared in the frontmatter's `inputs` key under `md`, and read as `md.input.<name>` ([section 8.7](#87-inputs)).
- **Item.** One top-level block in a layout container's default slot ([section 9.1](#91-items)) or in a host-language component's slot ([section 7.4](#74-the-host-contract)).
- **Nearest box** (of a block). The closest box around it in the expanded tree ([section 12.3](#123-the-expanded-tree)): a `box` (a `compmd` component's box among them), a host-language component's outer box, or one item of a host-language component's slot. List items, quotes, table cells, `each`, `if`, the slots of `compmd` components and `display=contents` components don't count. At the top level, it is the area the processor renders into. A positioned block is placed in its nearest box ([section 9.2](#92-common-params)), and its breakpoints follow its nearest box's width ([section 9.3](#93-breakpoints)).
- **Origin.** The range of the processed document that made an expanded node, with its occurrence ([section 12.3](#123-the-expanded-tree)).
- **Pack.** A document or published package that exports components ([section 6](#6-imports-and-exports)).
- **Parse tree.** The result of stage 1: the document as written, as mdast nodes and CompMD's own ([section 12](#12-document-tree)).
- **Permissive sandbox.** The trust level of a pack the processor's configuration gives more than the strict sandbox: the network to the origins listed for it, and `host` ([section 15](#15-security)).
- **Plain renderer.** Any CommonMark or GFM renderer without CompMD support ([section 14](#14-degradation-contract)).
- **Sandbox.** Where a host-language component's code runs when it isn't trusted: it sees only its contract, and reaches nothing else unless its pack is permissive ([section 15](#15-security)).
- **Slot.** A named part of a container's body, started by `:: #name`. Content before the first slot line is the *default slot* ([section 4.2](#42-slots)).
- **Strict sandbox.** The default trust level: a sandbox with no network, in which code sees only its contract ([section 15](#15-security)).
- **Template slot.** A slot rendered once per element of an array param ([section 7.5](#75-template-slots)).
- **Trust level.** How far a pack's code is trusted, which the processor's configuration sets per pack and a document can never raise: a strict sandbox, a permissive sandbox, or trusted ([section 15](#15-security)).
- **Trusted.** The trust level of the host's own code, built with its application: it runs outside a sandbox, and treats its params and slots as untrusted input ([section 15](#15-security)).

## 2. Documents

A CompMD document is a CommonMark + GFM document, usually with a `.comp.md` extension and a frontmatter key `md` naming its version.

| Property       | Value                                                                                          |
| -------------- | ---------------------------------------------------------------------------------------------- |
| File extension | `.comp.md`                                                                                      |
| MIME type      | `text/markdown; variant=compmd` (RFC 7763 media type; `compmd` to be registered in IANA's Markdown Variants registry, RFC 7764, when version 1 is published) |
| Base syntax    | CommonMark 0.31, GFM as GitHub renders it, alerts and math (section 2.3)                       |
| Encoding       | UTF-8                                                                                          |

**What makes a file CompMD.** A file is a CompMD document when its frontmatter has an `md` key, or when whoever opens it says so: the `.comp.md` extension or the media type above. A CompMD document without a version is version 1, permanently. A `.md` file without an `md` key is CommonMark, and CompMD processing never applies to it; processors MAY offer to read it as CompMD. Documents that are shared or renamed SHOULD keep the `md` key, so they stay CompMD on their own.

### 2.1 Frontmatter

Frontmatter is a block at the start of the document: YAML delimited by `---` lines, or TOML delimited by `+++` lines. Everything CompMD reads is under one key, `md`; every other key belongs to the author.

```yaml
---
md:
  version: 1
  import:
    - from: "@myorg/ui@1"
      names: [card, callout]
    - from: ./chart.jsx
      names: [chart]
  lang: en
title: Release notes
version: "1.4"
---
```

The author's `version` is `md.doc.version`; CompMD's is `md.version` inside the `md` key, and the two never mix.

| Key under `md` | Value                                                                          |
| --------------- | ------------------------------------------------------------------------------ |
| `version`       | `1`, or a string with a minor version (`"1.1"`); defaults to `1`               |
| `import`        | component imports (section 6.1)                                                   |
| `export`        | component exports (section 6.2)                                                   |
| `fonts`         | fonts of the document's own, by name (section 9.4)                              |
| `data`          | data imports (section 8.6)                                                     |
| `inputs`        | values the reader can change (section 8.7)                                     |
| `lang`          | the document's language, a BCP 47 tag; defaults to `en` (`md.lang`)           |
| `dir`           | the document's text direction, `ltr`, `rtl` or `auto`; defaults to the direction of `lang`'s script (`rtl` for `ar`, `he`, `fa`, `ur`, …, from CLDR); the expanded tree's root carries both (section 12.3) |
| `tz`            | the time zone of `md.today()`, an IANA name such as `Europe/Berlin` (`md.tz`) |
| `syntax`        | opt-in syntax the document uses, such as `[wiki-links]` (section 2.3)          |

- Every key outside `md` is the author's, readable as `md.doc.<key>`. `md.doc` never holds CompMD's own keys.
- CompMD adds keys only under `md`, so a later version never collides with an author's key, or with keys other tools read from the same frontmatter (`layout`, `permalink`).

**YAML.** Frontmatter between `---` lines is YAML 1.2 with the core schema: `no` is a string and only `true` and `false` are booleans, and `2026-10-21` is a string. Tags (`!!…`), anchors and aliases (`&a`, `*a`) and duplicate keys are not allowed (F033). Processors MAY cap frontmatter size (F033). A leading byte order mark is ignored. Write minor versions and other version-like values as strings: `1.10` is the number 1.1.

**TOML.** Frontmatter between `+++` lines is TOML 1.1 (a TOML 1.0 document is one too), and says the same as YAML would, so a document reads the same whichever it uses: strings, integers, floats and booleans are themselves; dates, date-times and times are strings, as TOML writes them (`2026-10-21`, `1979-05-27T07:32:00Z`); an infinity or NaN, which JSON can't hold, is a string too; tables are mappings, in the order they are written; arrays of tables are lists of mappings (`[[md.data]]`). Text that isn't TOML, a duplicate key among it, is F033, and so is a frontmatter over the processor's size cap.

**Metadata from a host.** A processor MAY receive a document's metadata apart from its text, for example from a host that keeps it in its own fields. Such metadata is equivalent to the same keys in frontmatter. A document whose text has its own frontmatter uses only that; there is no merging, and a processor that was also given metadata reports W115. Since metadata has no place in the text, a diagnostic about it (an unknown `md` key, an import that can't be loaded) is reported at line 1.

### 2.2 Versions

- A processor MUST reject a major version it does not implement (F001).
- A minor version only adds to its major version. A processor reading a document with a later minor version than it implements reports W110 once and continues; features it doesn't know then fail with their own diagnostics.
- A key under `md` that a processor doesn't know is W111, and is ignored; the diagnostic names the nearest known key. Diagnostics that follow from the ignored key (an F014 for `md.input.x` after a misspelt `inputs`) name the W111.
- A processor MAY warn when a document uses a feature from a later minor version than it declares.

### 2.3 Base syntax

CompMD's base syntax is what GitHub renders, plus math. Each part is common in real documents and reads well in plain renderers.

| Syntax | In compmd/1 | Tree |
| --- | --- | --- |
| CommonMark 0.31 | always | mdast |
| GFM: tables, task lists, strikethrough, autolinks, footnotes (`[^1]`) | always | mdast |
| Alerts: `> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]` | always | a `blockquote` with `alert` set to the type in lower case (`"note"`), without the `[!NOTE]` line |
| Math: `$…$` inline, `$$…$$` and ```` ```math ```` fences for display | always | mdast `inlineMath` and `math` |
| Wiki links: `[[Page]]`, `[[Page\|label]]` | opt-in, `md.syntax: [wiki-links]` | `wikiLink` with `target` and `label` |

- **Math** follows Pandoc's rule (`tex_math_dollars`), in full:
  - An opening `$` is unescaped and has a non-space character on its right.
  - A closing `$` is unescaped, has a non-space character on its left and no digit after it, and is outside braces: in the math, an unescaped `{` opens a group and `}` closes one, and a `$` inside an open group doesn't close the math. A `}` with no group open is ordinary content.
  - Outside a group, an unescaped `$` with white space on its left (a space, a tab or a line break) ends the attempt: the opening `$` is text, and the next `$` may open math again. So a later valid closer never reaches back past a `$` that follows white space.
  - So "costs $5 and $10" is text; in "It costs $5 and $6. Math $x^2$", only `$x^2$` is math; `$x{y$ z}$` is the math `x{y$ z}`, and `$x{y $ z}$` the math `x{y $ z}`; and in `{{$doc.title}} by {{$doc.author}}` no `$` closes, since the second one is inside the `{{` that follows the first.
  - GitHub differs: it doesn't close math before a letter or digit, and it ignores braces, so `$x$y` is math here and text there. Authors who want the same result everywhere put a space or punctuation after a closing `$`.

  Every parser makes math nodes, so trees agree; a renderer without a math engine shows the TeX source. A fenced code block whose language is `math` is display math, as on GitHub.
- **Diagrams need no syntax.** A fenced code block keeps its language (`mermaid`, …); a processor MAY render a code block by its language, as GitHub renders Mermaid. A document that imports a code renderer for a language renders its code blocks of that language through it (section 7.7); without one they stay code blocks.
- **Opt-in syntax** changes how existing text parses, so a document asks for it in `md.syntax`. `[[foo]]` next to a `[foo]: url` definition is a link inside brackets in CommonMark, and a wiki link only when the document opts in. What a wiki link's `target` points to is the processor's business; without pages to link to, it renders its label as text. In a GFM table, a wiki link's `|` is written `\|` (section 3.2). A name in `md.syntax` that a processor doesn't know is W111. Further opt-ins come in minor versions.
- **Links to a passage** of the document are ordinary links whose destination is a text fragment, the web's [text directive](https://wicg.github.io/scroll-to-text-fragment/) (`#:~:text=[prefix-,]start[,end][,-suffix]`, each part percent-encoded): `[price: 12](#:~:text=price:%2012)`. A browser shows the passage on the rendered page. A tool that shows the document's source, such as an editor beside its preview, MAY select the passage in the source instead, its first match after the prefix and before the suffix, so a tutorial can point at the text to change. They are not CompMD syntax, and a plain renderer shows them as links.
- **Processors don't add syntax.** A CompMD document parses the same in every conforming parser. Anything else a processor offers is a component, for example in an ambient pack (section 6.3): `:mark[text]` rather than `==text==`.
- **Raw HTML** is parsed as CommonMark says: HTML blocks and inline HTML are `html` nodes. A processor MUST NOT render raw HTML from a document its user doesn't trust; by default it sanitizes it with an allowlist like GitHub's (`details`, `summary`, `sub`, `sup`, `kbd`, `br`, `img` with `src` and `alt`, `a` with `href`; no scripts, styles or event attributes) or shows it as text. HTML is opaque to CompMD: no component lines inside an HTML block (section 3.2) and no interpolation in it (section 8.1).

## 3. Syntax

CompMD adds five block-level line forms and one inline form. The number of colons tells the form, and every form is recognizable from its own line, without lookahead.

| Form               | Marker  | Example                                        | Ends at                |
| ------------------ | ------- | ---------------------------------------------- | ---------------------- |
| Container open     | `:::`   | `::: card {title="Setup"}`                     | its matching closer    |
| Param continuation | `::: +` | `::: + icon=rocket`                            | end of line            |
| Container close    | `::: /` | `::: /card`                                    | end of line            |
| Leaf               | `::`    | `:: chart[Weekly installs] {src=installs.csv}` | end of line            |
| Slot               | `:: #`  | `:: #footer`                                   | end of line            |
| Inline             | `:`     | `:badge[beta]{tone=info}`                      | the closing `]` or `}` |

A code block's info string MAY also hold a param list after its language, ```` ```mermaid {theme=dark} ````. It is read only when a code renderer renders the block (section 7.7); otherwise the info string stays as written, so other tools' conventions there (`{.class}`, `title="…"`) are untouched.

### 3.1 Grammar

```abnf
component-line        = indent ( container-open / param-cont / container-close / leaf / slot ) *WSP EOL
indent          = 0*3SP                          ; counted from the content column (section 3.2)
container-open  = ":::" 1*WSP name [ 1*WSP param-list ]
param-cont      = ":::" 1*WSP "+" 1*WSP param-body
container-close = ":::" 1*WSP "/" name
leaf            = "::" 1*WSP name [ fallback ] [ *WSP param-list ]
slot            = "::" 1*WSP "#" name
inline          = ":" name fallback [ param-list ]          ; no space before "{"

fallback        = "[" inline-markdown "]"                  ; ends at its matching "]" (section 3.2)
param-list      = "{" *WSP [ param-body ] *WSP "}"
param-body      = param *( 1*WSP param )
param           = key "=" value / "." name / "#" name / key
key             = [ name ":" ] name                         ; breakpoint prefix, section 9.3
name            = ALPHA *( ALPHA / DIGIT / "-" / "_" )
value           = quoted / expr / json-array / json-object / bare
quoted          = DQUOTE *( string-char / escape / interpolation ) DQUOTE
escape          = "\" ASCII-punctuation
expr            = "(" cel-expression ")"                    ; CompMD CEL profile, section 8.2
bare            = 1*bare-char
bare-char       = any Unicode character except white space, DQUOTE, "(", ")", "[", "]", "{" and "}"
```

**Values.** The first character of a value decides its kind, and each kind finds its own end:

| First character  | Kind                | Ends at                                                                                                        |
| ---------------- | ------------------- | -------------------------------------------------------------------------------------------------------------- |
| `"`              | string              | the next `"` not escaped                                                                                       |
| `(`              | expression          | the matching `)`, counting parentheses outside CEL string and bytes literals (`"…"`, `'…'`, triple-quoted, `r"…"`, `b"…"`) |
| `[`, `{`         | JSON array, object  | the matching `]` or `}`, counting outside JSON strings; RFC 8259, on one line                                  |
| anything else    | bare                | the next white space or `}`                                                                                    |

- A param list ends at the first `}` that is not inside a value.
- In a string, a backslash escapes ASCII punctuation (`\"`, `\\`, `\{`); before any other character it is a literal backslash, so `"C:\dir"` is `C:\dir`.
- A bare value can't contain `(` or `{`: `grid-template-columns=repeat(3, 1fr)` and `title={{md.doc.title}}` are F011, whose message suggests quoting (`grid-template-columns="repeat(3, 1fr)"`, `title="{{md.doc.title}}"`) or an expression (`title=(md.doc.title)`).
- An empty value (`title=`) is F011; `title=""` is the empty string.
- After an inline component's `]`, `{{` starts an interpolation, not a param list.
- Names are ASCII and case-sensitive. Bare values and strings may hold any Unicode text.
- **Naming convention.** Component, slot and param names SHOULD be kebab-case (`habit-heatmap`, `side-panel`, `align-items`). `_` is allowed so names from elsewhere (file stems, data) need no renaming. Input and `as` names are always used in expressions, so they are CEL identifiers: one word or snake_case (`region`, `start_date`). F002's suggestion matches names regardless of case.
- **Names expressions can't use.** A param of a `compmd` definition (other than a `name` param, which binds a name and is never read, like a template slot's `as`), an `as` name and an input are variables in expressions, so they can't be CEL's reserved words (`as`, `break`, `const`, `continue`, `else`, `false`, `for`, `function`, `if`, `import`, `in`, `let`, `loop`, `namespace`, `null`, `package`, `return`, `true`, `var`, `void`, `while`) or its type names (`bool`, `bytes`, `double`, `duration`, `dyn`, `int`, `list`, `map`, `null_type`, `string`, `timestamp`, `type`, `uint`): F013. A param of a host-language component isn't an expression variable, so `chart {type=bar}` is fine.

### 3.2 Recognition rules

1. Component lines are recognized wherever a CommonMark fenced code block could start: at document level, inside block quotes, list items and CompMD containers. Indentation is counted from the content column of the enclosing list item or block quote; at 4 or more spaces past it, a line is indented code. Component lines interrupt paragraphs, so they are never lazy continuation lines.
2. A container opener or leaf directly after a paragraph line, without a blank line, is W108: plain renderers read it as part of the paragraph, which can change the structure around it (for example, join two lists that CompMD reads as separate). Closers, slot lines and continuation lines don't start new content, so they may follow a paragraph line directly.
3. Component lines and inline components are never recognized inside code spans, fenced or indented code blocks, HTML blocks, or link destinations. An HTML block runs to the next blank line, so in `<div>` followed directly by `::: card`, the `::: card` line is part of the HTML; a line inside an HTML block that starts with `::` is W116. A blank line after `<div>` ends the HTML block, and the card parses.
4. An inline component is recognized only when its `:` is at the start of a line or preceded by white space or by punctuation other than `:` and `\`. So `10:30[x]` and `std::vec[0]` are plain text.
5. An inline component's param list follows its `]` directly. `:badge[beta] {tone=info}` is a component without params followed by the text `{tone=info}`, and W107 reports it.
6. In a GFM table, a `|` inside an inline component or a wiki link is written `\|`, as GFM requires inside code spans, because GFM splits rows into cells first: `:badge[x]{show=(a \|\| b)}`, `[[Home\|start here]]`. Unescaped, the row gets an extra cell, which GFM drops when the table has fewer columns.
7. A line that begins (after its indentation) with `::` but matches no CompMD form, such as `:::card` or `:: /card`, is a **malformed component line**. Processors MUST report F016 for it rather than render it silently as text.
8. A backslash escapes CompMD syntax: `\::: card` and `\:badge[x]` are literal text, and the backslash is not rendered by CompMD processors.
9. A fallback ends at the `]` that matches its `[`: brackets nest, and `\[` and `\]` don't count. As in CommonMark's link text, a code span binds tighter than the brackets, so a `]` inside one doesn't end the fallback: `:a[b `c]` d]` has the fallback ``b `c]` d``, with the code span `c]`, as plain renderers show it. A run of backticks that no run of the same length closes is text, and its brackets count.

### 3.3 Canonical form (informative)

A formatter keeps a document's meaning, so it changes only whitespace and blank lines:

- one space after `:::` and `::`, and between params; one space before `{` on block lines, none on inline components: `:::card   {title="A"   tone=warn}` becomes `::: card {title="A" tone=warn}`;
- a blank line before and after block component lines, which also avoids W108.

It never changes quoting (a quoted value is always a string, a bare one is typed by the signature, so `count="3"` and `count=3` can differ), param order, how params are split across continuation lines, or the text.

## 4. Containers, leaves, inline components and slots

### 4.1 Containers

A container opens with `::: name` and MUST close with `::: /name`, where both names are identical. Its body is ordinary CompMD: paragraphs, lists, tables, code, leaves and further containers.

- Nesting is determined by names only; all fences use exactly three colons.
- A closer MUST match the innermost open container. Mismatch handling is in section 10.
- CompMD containers nest with CommonMark's containers: a CompMD container opens and closes inside the same list item or block quote, and lists, quotes and code nest freely inside it. A closer belongs to the list item or quote it is written in. A closer naming a container opened outside its list item or quote is F032; that container closes at the end of its own parent.

```md
- Install

  ::: card {title="Setup"}
  Run `rayplay init`.
  ::: /card

> ::: callout {kind=tip}
> A callout in a quote.
> ::: /callout
```
- A container MAY be empty (opener directly followed by its closer).
- Containers nest, up to the depth every processor renders (section 8.5). A container MAY contain another container of the same name.

### 4.2 Slots

A slot line `:: #name` inside a container starts the named slot; content runs until the next slot line or the container's closer.

- Content before the first slot line belongs to the **default slot**. No marker exists for it, so default content always comes first.
- A slot name MUST be declared by the component's signature (F006). Each named slot MAY appear at most once per container (F007).
- A slot line directly inside a container belongs to that container; a slot line outside any container is error F015.
- Slot order in the source does not set render order; the component decides where each slot renders.

### 4.3 Leaves

A leaf `:: name[fallback] {params}` is a block-level component with no body. It occupies one line, plus continuation lines (section 5.2).

- The fallback SHOULD be present and SHOULD be written as readable prose, because it is what plain renderers and failing renderers show (W101 if missing).

### 4.4 Inline components

An inline component `:name[fallback]{params}` appears within paragraph text, headings, list items and table cells.

- The fallback is REQUIRED for inline components, since the `[` is part of what makes the form recognizable.
- The fallback is parsed as inline Markdown and MAY contain other inline components.

### 4.5 Fallback rendering

When a CompMD processor cannot render a component (unsupported definition language, runtime error, missing import in lenient mode), it MUST render its fallback and report the matching diagnostic:

- a leaf or inline component: its fallback text;
- a code block a code renderer renders (section 7.7): the code block, as a plain renderer shows it;
- a container: its default slot, then each named slot in source order, as plain Markdown, so no slot's content is lost;
- an `if` whose `when` fails: both branches, as a container;
- an `each` that fails: its template once, as a plain renderer shows it.

**A component on its way.** A use of a component whose pack is pending (section 6.4) renders the same fallback, marked as pending: in the expanded tree it is a `componentPending` node around the fallback (section 12.3). It reports no diagnostic. A renderer SHOULD show that the content is loading, without hiding the fallback, and draws the component in its place when its pack arrives.

## 5. Parameters

Parameters are `key=value` pairs, checked against the component's signature. They never span lines except through continuation lines, so a broken quote or bracket damages only its own line.

### 5.1 Forms

| Written          | Means                                                  |
| ---------------- | ------------------------------------------------------ |
| `title="Setup"`  | string `Setup`                                         |
| `icon=rocket`    | bare value; typed by the signature                     |
| `count=3`        | number 3 if the signature says number, else string `3` |
| `open`           | boolean `true`                                         |
| `tags=["a","b"]` | JSON array                                             |
| `meta={"id":1}`  | JSON object                                            |
| `.wide`          | adds class `wide` (repeatable)                         |
| `#intro`         | sets id `intro`                                        |
| `md:gap=l`       | `gap` override from breakpoint `md` up (section 9.3)   |

- A bare value is converted using the declared type: `number`, `boolean` (`true`/`false`), `string`, or an enum member. Conversion failure is F009.
- Each key MAY appear once per component invocation, counting continuation lines (F017 on a repeat).
- `class` and `id` are accepted by every component and need no declaration. `class` and `.name` add up: `{.person class=(p.team) .wide}` gives the classes `person`, the value of `p.team` and `wide`, in written order, without duplicates. `id` and `#name` set the same thing, so both together is F017. So are `lang` (a BCP 47 tag) and `dir` (`ltr`, `rtl`, `auto`), for a part in another language: `::: box {lang=fr}` around a French quote, or `dir=auto` around text from data whose direction isn't known. A code block a code renderer renders also accepts `alt`, its text alternative, and `render`, what it shows (section 7.7). These names are the processor's: a signature that declares `class`, `id`, `lang`, `dir` or a common param (section 9.2, `width`, `object-fit`, …), or a code renderer's that declares `alt` or `render`, is F013. The processor applies them to the box or the block, and never passes them to the component (section 7.4), so such a param could never reach it.
- A param or slot name may contain `-`. In expressions and interpolation paths, which follow CEL's identifier rules, it is written with `_`: inside a definition, `align-items` is read as `align_items`, and the slot `:: #side-panel` is placed with `{{md.slot.side_panel}}`. Two params of one component, or two of its slots, whose names differ only in `-` and `_` are F013.

`name=(expr)` passes the result of an expression (section 8.2), typed by the expression. `{{path}}` is allowed in param values only inside quoted strings.

### 5.2 Continuation lines

A `::: + params` line adds params to the immediately preceding container opener, leaf, or continuation line. It takes the same param syntax without braces.

```md
::: grid {gap=l align-items=start}
::: + md:grid-template-columns="2fr 1fr"
::: + lg:gap=2.5rem
```

A continuation line anywhere else is error F012.

### 5.3 Validation

A processor MUST validate every invocation against the signature: unknown keys (F008), type mismatches (F009) and missing required params (F010). Each diagnostic points at the param, not the whole line.

## 6. Imports and exports

Every `.comp.md` document can import components, fonts and functions (section 7.9) and export its own; a **pack** is simply a document (or published package) that exports components, fonts or functions. Both are declared under the `md` frontmatter key, as `import` and `export`.

```yaml
---
md:
  version: 1
  import:
    - from: "@myorg/ui@1"
      names: [card, callout]
    - from: "@other/kit"
      names:
        - name: card
          as: promo
    - from: ./chart.jsx
      names: [chart]
    - from: "@acme/icons"
      names: "*"
    - from: "@acme/harbour-look@1"
      fonts: [harbour-serif]
    - from: "@comp-markdown/qr-code@0"
      functions: [wifiEscape]
      as: qr
  export:
    pack: "@myorg/release-kit"
    version: "1.2.0"
    names: [callout, { name: chart, as: trend-chart }]
    fonts: [harbour-serif]
    functions: [releaseLabel]
---
```

### 6.1 Imports

| Key                   | Type                               | Rule                                                                                                                |
| --------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `md.import`          | list of entries                    | optional; `@compmd/core` is always imported and never listed                                                           |
| `import[].from`       | string                             | required; `@scope/pack`, `@scope/pack@<version>` with a semver version or range (`@1`, `@^1.4.2`, `@1.4.2`), or a relative path (`.comp.md`, `.js`, `.ts`, `.jsx`, `.tsx`, `.svelte`) |
| `import[].integrity`  | string                             | optional; a [Subresource Integrity](https://www.w3.org/TR/SRI/) hash of the pack (`sha512-…`); requires an exact version (F009 otherwise) |
| `import[].names`      | list (at least one entry) or `"*"` | the components it takes; an import has at least one of `names`, `fonts` and `functions`                             |
| `import[].fonts`      | list (at least one entry) or `"*"` | the fonts it takes (section 9.4), with the entries `names` has                                                      |
| `import[].functions`  | list (at least one entry) or `"*"` | the functions it takes (section 7.9), by their names, which an import never changes                                 |
| `import[].as`         | name                               | the namespace its functions are called with; by default the source's (section 7.9). It names no component or font   |
| `names[]` as a string | name                               | imports that export under the same local name                                                                       |
| `names[].name`        | name                               | the export's name in the source                                                                                     |
| `names[].as`          | name                               | the local name; defaults to `name`                                                                                  |

- A component file (`.js`, `.ts`, `.jsx`, `.tsx`, `.svelte`) exports exactly one component, its default export, with the binding's default `runtime`, named after the file stem as written (`HabitHeatmap.jsx` exports `HabitHeatmap`). Names are never converted between cases; `as` renames. A stem that isn't a valid name needs `as`.
- `names: "*"` imports every exported component of the source under its exported name, `fonts: "*"` every exported font, and `functions: "*"` every exported function.
- A font is named as a component is, `{name, as}` renaming it, but its names are apart from the components': a font and a component may share a name.
- Scoped names never appear in the body; `::: @myorg/card` is a malformed component line (F016).
- **Pinning.** A range takes the newest matching release, so a pack's next release changes what the document renders. A document that must not change pins an exact version with `integrity`; a processor MUST check the hash and refuse a pack that doesn't match (F035). Tools write the hash; it is the one the registry publishes (section 6.4). A pack pins its own imports the same way; a processor MAY warn when a pinned pack imports a range. The spec defines no lock file; a processor MAY keep one.

```yaml
import:
  - from: "@acme/charts@1.4.2"
    integrity: sha512-9c1fQe…
    names: [chart]
```

### 6.2 Exports and pack identity

| Key              | Type                 | Rule                                                                        |
| ---------------- | -------------------- | --------------------------------------------------------------------------- |
| `md.export`     | mapping              | optional; a document without it exports nothing                             |
| `export.pack`    | string `@scope/name` | optional; the pack's published name. Required only to publish to a registry |
| `export.version` | semver string        | optional; the pack's version                                                |
| `export.names`   | list or `"*"`        | the components it exports: strings or `{name, as}` mappings, where `as` is the public name; an export has at least one of `names`, `fonts` and `functions` |
| `export.fonts`   | list or `"*"`        | the fonts it exports (section 9.4), with the entries `names` has            |
| `export.functions` | list or `"*"`      | the functions it exports (section 7.9), by their names                      |

- An exported name MAY be a local definition or an imported local name, so packs can re-export.
- `names: "*"` exports every local definition, but not imports; re-exports are always listed. `fonts` is the same: `"*"` exports every font `md.fonts` declares, and an imported font is exported by listing it. `functions: "*"` exports every function the document defines; a document never re-exports an imported function, which keeps its own namespace (section 7.9).
- If the pack is also described by a registry manifest (such as `package.json`), `pack` and `version` MUST match it (F022).
- Importing a document by path needs no `pack` key; the path identifies it.

### 6.3 Resolution

A name in the body resolves through these sources, highest priority first:

1. Local definitions (`component=` fences in this document).
2. Explicitly listed imports.
3. Wildcard (`"*"`) imports and `@compmd/core`, at the same level.
4. Ambient packs a processor provides.

Rules:

- Two local names from levels 1 and 2 that are equal are F013, reported on the second declaration.
- A wildcard name equal to a level 1 or 2 name is silently shadowed, so a pack update can never change the meaning of a name you defined or listed.
- A name provided by two sources at level 3 (two wildcard imports, or a wildcard import and `@compmd/core`) is not an error until it is used; using it is F023, and listing it explicitly resolves it. So neither a pack update nor a new `@compmd/core` version can silently change what a name means.
- A name provided by two ambient packs at level 4 is the same: not an error until it is used; using it is F023, naming both packs, whatever order the processor has them in, and a local definition or an explicit import of the name resolves it. So a new version of one ambient pack can't silently change what a document shows.
- **Code blocks resolve by language** (section 7.7): a code block's language selects the code renderer, among the components the document can name, whose signature names that language, through the same levels. Two at the same level are F023 when a block of that language is used; listing one explicitly resolves it. Renaming a code renderer on import (`as`) renames it as a leaf only; it still renders its language.
- **Fonts resolve the same way**, among names of their own (section 9.4): the fonts `md.fonts` declares at level 1, those an import lists at level 2, and those of `fonts: "*"` at level 3. Two equal names at levels 1 and 2 are F013, a name at level 3 is shadowed by one above it, and a name two wildcard imports give is F023 where a param uses it. Importing a font its source doesn't export is F021.
- **Functions resolve by namespace** (section 7.9), not through these levels: a document's own functions are called by their names alone, an import's by its namespace and their names, and `@compmd/core`'s as `md.`. Two imports that give one namespace are F023, at the second import's `from`, whether or not their functions are called; `as` resolves it. Importing a function its source doesn't export is F021.
- **Keywords.** `if`, `each`, `value` and `box` are fixed for a major version: no document may define, import, export or rename to them (F013).
- A local definition or explicit import with the name of another `@compmd/core` component shadows it, with W112. A name `@compmd/core` adds in a later version therefore never breaks a document that already uses it.
- Importing a name its source does not export is F021, reported on that `names` entry.
- Import cycles are F020, reported on the `from` that closes the cycle.
- **Scope is lexical.** An imported definition resolves names and `md.doc` in its own document, never in the importer's, and an example (section 7.8) in its own, never in the document it is in. A `compmd` definition's body is a document of its own too: it resolves footnotes and link reference definitions among its own lines, so a `[^1]` in a body doesn't reach a note outside it. Slot content resolves in the document it is written in: in `::: card` … `::: /card`, the content's components, `md.doc`, `md.input` and `each` variables are the caller's, even though `card`'s body comes from another document.

**Ambient packs.** A processor MAY provide packs that every document imports implicitly, like `@compmd/core`, at the lowest priority, so local names and imports always win. Names from them are not portable: another processor reports F002 and renders fallbacks. A processor SHOULD also let documents import an ambient pack explicitly (`from: "@host/components"`), so a document can state what it depends on, and MAY report W113 for each ambient name used. Such an import is an import like any other: the names it lists are at level 2 and its wildcard at level 3, so it chooses between two ambient packs, and F013 applies to it.

- **An ambient pack's name is the processor's.** A document that imports an ambient pack by name gets the processor's pack, never a registry package of the same name, as for `@compmd/*` (section 6.4). So a package published under a host's pack name can't stand in for the host's components.
- An ambient pack MAY declare components the host implements, by their signatures alone (section 7.1).

**Libraries a processor offers.** A processor MAY also offer libraries that component code imports by their npm name (`import * as d3 from "d3"`, section 7.6). Like names from ambient packs, they aren't portable: on a processor that doesn't offer the library, the component renders its fallback with W121. A processor MAY report W113 for each component whose code imports one.

### 6.4 Packages and the registry

- **`@scope/pack` is the npm package of that name**, fetched from the [npm registry](https://www.npmjs.com) or an npm-compatible registry the processor is configured with (a private registry, a mirror). A processor MAY resolve from a local cache or installed packages, so documents work offline. It MAY offer other registries with the same naming. What a pack on a registry must be, how a processor reads one, and the library packs packs share are in the companion [*CompMD packs on a registry*](compmd-registry-v1.md).
- **The pack's document** is named by the `compmd` field of its `package.json`: its path (`"compmd": "./kit.comp.md"`), or, when the field is an object, its `document` (`"compmd": { "document": "./kit.comp.md" }`); by default `index.comp.md`. An object may say more about the pack, such as the languages its code renderers read (the companion); one with `library` is a library pack, which has no document (the companion). `@scope/pack/file` (in a data `from`, section 8.6) is that file in the package.
- **`package.json` is the registry manifest** that `export.pack` and `export.version` must match (F022). Its `integrity` is the hash an import's `integrity` key holds.
- **A release is the pack it was imported as.** A release whose `package.json` `name` isn't the pack the import names, or whose `version` is outside the import's version, can't be loaded: F026, with the reason in the message. So a release, from a cache, a store or a registry, never arrives under another pack's name, and never takes that pack's trust (section 15).
- **`@compmd/*` is reserved** by this spec and never fetched from a registry: processors build `@compmd/core` in, whoever holds that scope on a registry. A processor serves the `@compmd/` packs it builds in: `@compmd/core` always, and others only when its host lists them as ambient (section 6.3), such as a sandbox's own components; importing one the host doesn't list is F026. Such a pack's components are ones the host implements (section 7.1), at the trusted level, since their code ships with the processor.
- Names are always scoped; an unscoped `from` that isn't a relative path is F026.
- An import whose source can't be loaded (a missing file, no release matching the version) is F026. Its names are dropped, and their uses render fallbacks without F002.
- **Pending packs.** A processor whose host gets packs while a reader views the document (from a registry, in an editor) MAY render before a pack arrives. Its host then names the packs, and the data sources (section 8.6), it is still getting: they are *pending*. A pending import reports nothing: its names stand for pending components, whose uses render their fallbacks marked as pending (section 4.5). When the pack arrives, the document renders again (section 8.5). The processor never decides that a pending source failed; the host does, on an error from the registry or after a time it chooses, and processes again without it among the pending: an import that can't be loaded then, F026. A processor that never fetches while it renders has no pending sources.
- **Which packs a document may import** is the processor's configuration. By default, any pack in the registry: its code runs in the strict sandbox (section 15), so a pack nobody reviewed can't reach the reader's data, and only documents that import it are affected. A processor MAY instead allow only the packs its configuration lists, and MAY deny packs by name or version. A pack it doesn't allow is F026, with the reason in the message. A deny list is the host's own policy (content it won't show, packs it won't serve, licences, misuse); it isn't what keeps readers safe, which the sandbox does for every pack, known or not.
- **The processor gets packs.** A processor that renders for a reader fetches packs itself or through its own cache, so the registry doesn't learn who reads which document (section 15, "Privacy"). Its configuration MAY instead let the reader's browser fetch them, from the registries the configuration names; it SHOULD then tell its readers, since the registry learns which packs they load ([*CompMD packs on a registry*](compmd-registry-v1.md), section 4). A document can never choose this. A processor MAY cap a pack's size; a larger pack is F026.
- **Built modules.** A component file in a pack MAY be a built ES module (`.js`, the plain binding of section 7.6) with every library it imports bundled in, but its binding's runtime and the libraries its pack names in `peerDependencies`, which the processor provides (section 7.6). A built module SHOULD be one file, with no relative imports: a processor that passes a built module's text to where it runs can't load one that imports files of its own, and renders its components' fallbacks with W121. A processor MAY load such a file where it runs the component, by its place in the pack (the pack, its version and the file's path), instead of passing its text: the file MUST be the one the pack published, from files checked against the pack's integrity when the processor got them (F035). Loaded once, it can be cached by its place, since a published version never changes.
- **Compiled ahead.** A processor MAY compile a pack's source component file (JSX, TSX, Svelte, TypeScript; section 7.6) once, before a document needs it, from the file the pack published, and load the result where it runs the component, by the file's place, instead of compiling its text there. The result is the same code compiling it there would give; it runs at its pack's trust, as its source would, and can be cached by the place, as a built module can.
- **However a processor gets a registry pack, it is a registry pack.** One the host installed with an application, one it keeps in its own store of published versions (a marketplace), and one fetched while a reader views the document are the same pack: its files are checked against its integrity, its trust is what the configuration gives it, never trusted (section 15), and caching by its place holds for each.
- **What a pack needs from the processor** is the `peerDependencies` of its `package.json`: its binding's runtime with the lowest version it works with (`"svelte": "^5.40"`), and the libraries it expects the processor to provide (`"d3": "^7"`), which the processor offers or gets from a registry as library packs ([*CompMD packs on a registry*](compmd-registry-v1.md), section 5). A processor checks them when it resolves the pack, against the runtimes and libraries it has (section 7.6): one it doesn't have, or has at a version outside the range, is W121 on the import, naming it, the range and the version it has. The import is kept: the pack's components that don't need it still render, and those that do render their fallbacks with W121.
- **The spec version a pack is written for** is its `package.json`'s `compmd.spec`, `MAJOR.MINOR` as a document's `md.version` is (section 2.1): `"compmd": { "document": "./kit.comp.md", "spec": "1.0" }`. A library pack names it too. A pack without one, or whose `compmd` is a path, is written for `1.0`. A processor checks it when it resolves the pack, as it checks a document's version (section 2.2): a major version it doesn't implement, or a value that isn't a version, can't be loaded (F026, naming the version); a later minor version than it implements is W110 on the import, naming the version, and the pack is loaded, what it uses that the processor doesn't know failing with its own diagnostics. A library pack of a major version the processor doesn't implement is one it doesn't have (W121 on the import that needs it); one of a later minor version is W110 on that import.

## 7. Defining components

A component is defined in a fenced code block whose info string is the source language followed by `component=<name>`, the language one of the definition languages in the table below. A function is defined in the same way, with `function=<name>` (section 7.9). Plain renderers show it as highlighted code; CompMD processors remove it from the rendered output. The first word is always the source language, so plain renderers can highlight it; anything else goes in attributes after it. A code block in any other language is content, even with `component=` in its info string.

| Language | `runtime` (default first)        | Defined in                     |
| -------- | -------------------------------- | ------------------------------ |
| `compmd`    | none, every processor runs it    | section 7.2                    |
| `jsx`, `tsx` | `react@19`, or `preact@10`   | the React binding (section 7.6) |
| `svelte` | `svelte@5`                       | the Svelte binding (section 7.6) |
| `js`, `ts` | none: plain JavaScript         | the plain binding (section 7.6) |

- `runtime=<framework>@<major>` names the framework a host-language component is written for: ```` ```svelte component=card runtime=svelte@5 ````. Without it, the binding's default applies. An **exported** host-language component without `runtime` is W117, since the default may move to a later major version. Plain JavaScript has no `runtime` and no W117; a `js` or `ts` component with a `runtime` names a runtime no processor has (W102).
- Host-language components run through the host contract (section 7.4); a **binding** maps it to one framework. Version 1 has bindings for plain JavaScript, React and Svelte 5; others (Vue) come in minor versions. A processor without the binding or runtime renders fallbacks (section 4.5) and reports W102.

- **The component's box.** A definition fence MAY end with a param list, which styles the component's box (section 9.2), as `:host` styles a custom element: ```` ```compmd component=card {.card padding=s md:padding=m} ````. It takes the common params, `class`, `id`, `lang` and `dir`, and on a `compmd` fence also `box`'s own params (`display`, `gap`, …). Its expressions are evaluated for each invocation, in the definition's scope: a `compmd` definition's params, `md.doc` of its own document and `md.data`. Breakpoints pass through as in the body (section 9.3). A signature fence MAY end with a param list too, taking what a host-language definition fence takes: it styles the box of the component it attaches to, as that component's definition fence would (```` ```compmd component=qr-code signature {width=12rem max-width=100%} ````), so a component whose code comes built, with no definition fence, still gives its box defaults, and a processor that doesn't run it still knows its box. A component whose definition fence and signature fence both have a param list is F036, at the signature fence's `{`: the definition fence's list is kept.
- A definition fence MAY appear anywhere at document level; the name is visible to the whole document.
- An imported `.comp.md` file MAY hold several definitions; it offers those listed under `md.export`.
- A definition whose body contains a fenced code block uses a longer outer fence, or `~~~`, as CommonMark requires: a fence closes only at a fence of the same character that is at least as long.

`````md
````compmd component=snippet
params:
  code: string
---
```sh
{{code}}
```
````
`````

### 7.1 Host-language definitions

````md
```svelte component=card runtime=svelte@5
<script>
  let { title, icon = "info", children, footer } = $props();
</script>
<section class="card"><h3>{title}</h3>{@render children?.()}<footer>{@render footer?.()}</footer></section>
```
````

**Signatures.** A host-language component's signature (params, types, defaults, slots) comes from a `compmd` **signature fence**, or is derived from the component:

````md
```compmd component=card signature
params:
  title: string
  icon: info | rocket | warning = info
slots: [default, footer]
```
````

- A signature fence uses the `compmd` language with the `signature` flag, holds only the signature (section 7.3; no `---` or body), and attaches to the component of that name, whether defined in the same document or imported from a component file.
- **Components the host implements.** In an ambient pack (section 6.3), a signature fence with no component of its name declares one whose code the processor provides, such as a component built with the host application. Its uses are validated against the signature and rendered through the host contract with the processor's code. That code is the host's own, so it runs only where trusted code runs: when the configuration gives the pack the trusted level (section 15). At another level its uses render their fallbacks. In any other document, a signature fence with no component of its name is F002.

````md
```compmd component=stars signature
params:
  value: number
```
````
- **Exported** host-language components MUST have a signature fence (F029). Packs are used by processors that may not run the component, and still need validation and fallbacks.
- **Local** host-language components MAY omit it. The processor then derives what it can: TypeScript prop types, Svelte `$props()`, Vue `defineProps`/`defineSlots`, destructuring defaults, and node or snippet props as slots. Anything not derivable is `dyn` and passed through unchecked, with W105.
- When a signature fence is present it is authoritative. A processor that can analyse the component SHOULD check that it conforms and report W104 for any mismatch (for example a signature param with no matching prop).

### 7.2 The CompMD definition language

A `compmd` definition has a signature header, a `---` line, and a body of CompMD. It needs no host framework, so it renders in every CompMD processor.

````md
```compmd component=card {display=flex flex-direction=column gap=s padding=m border=subtle border-radius=m class=(tone)}
params:
  title: string
  icon: string = "info"
  tone: info | warn = info
slots: [default, footer]
---
# {{title}}
{{md.slot}}

{{md.slot.footer}}
```
````

**A block invocation** of a `compmd` component is one box, styled by the fence's params, holding the body (section 9.2).

**An inline invocation** of a `compmd` component (`:badge[beta]{tone=info}`) is one inline box, styled by the fence's params under the caller's as a block invocation's is, holding the children of its body's paragraph; a body that isn't a single paragraph renders the fallback. The box is laid out as an inline block, so its padding, border, radius and background apply as they do to a block's. `box`'s own params (`display`, `gap`, …) on the fence don't apply to it, since what it holds is text. In the expanded tree it is a `componentInline` named `box` (section 12.3); an invocation with no params for its box, from its fence or its caller, is its paragraph's content alone, as a box with nothing to style would change nothing.

**What a body knows of its invocation.** Besides its params and slots (section 8.1):

- **`md.fallback`** is a leaf's or an inline invocation's fallback: its rendered content where it is interpolated in text, and its plain text in an image's alt text. A badge's body is `{{md.fallback}}`, and a figure's `![{{md.fallback}}]({{src}})` above `{{md.fallback}}` makes one sentence the caption and the image's alt. A container has no fallback of its own (its slots are), so `md.fallback` in the body of a definition that declares slots is F014. For a code block a definition renders (section 7.7), it is the block's `alt`, else the block's code, as text.
- **`md.slots.<name>`** is `true` when the caller gave that slot content, `false` otherwise, `md.slots.default` for the default slot, in the definition's expressions: its fence's params and the expressions in its body. `::: if {when=(md.slots.middle)}` leaves out the box of a slot not given, and a fence's `grid-template-columns=(md.slots.middle ? "1fr 1fr 1fr" : "1fr 1fr")` counts the columns. It isn't a path for interpolation.

**Headings in a body are relative** by default: `#` is one level below the heading the invocation is under, `##` two levels below, and so on, up to level 6; with no heading above the invocation, `#` is level 1. So `card`'s title is an h3 under `## What changed` and an h2 under the document's `#` title, and the outline stays correct wherever `card` is used. Slot content isn't shifted: the caller wrote its levels. A definition whose headings must keep their written level (a title page) declares `headings: absolute` in its signature (section 7.3). The parse tree keeps the written levels; the expanded tree has the computed ones (section 12.3).

### 7.3 Signatures and type declarations

A signature (the header of a `compmd` definition, or a signature fence) is YAML: `params` maps each param name to a declaration, `slots` lists slot names, `doc` and `examples` document the component, and `parent`, `category` and `keywords` say how tools list it (*Documentation*, below). The same declarations are used for `inputs` (section 8.7) and, with `from`, for a data import's `schema` (section 8.6).

A declaration has a short form, a YAML string in this grammar:

```abnf
type-decl = type [ "?" ] [ 1*WSP "=" 1*WSP default ]
type      = "string" / "number" / "boolean" / "date" / "array" / "object" / "json"
          / "length" / "space" / "color" / "tracks" / "areas" / "surface" / "border" / "radius" / "shadow" / "angle"
          / "name" / "file" / "url" / enum / input
enum      = name 1*( *WSP "|" *WSP name )
input     = "input<" ( type / "enum" ) ">"          ; a bound input (section 7.4); never of file or url
default   = value                                 ; the param value grammar, section 3.1
```

and a long form, a YAML mapping for what the short form can't say well:

```yaml
params:
  tone: info | warn = info              # short form
  icon: string?
  level: L | M | H | Q?                 # an optional enum
  meta:                                 # long form
    type: object
    default: {a: 1}
    doc: Extra data passed to the chart
```

| Key       | Rule                                                                                      |
| --------- | ----------------------------------------------------------------------------------------- |
| `type`    | required; a `type` from the grammar above, with an optional `?`                           |
| `default` | optional; any YAML value of that type                                                     |
| `doc`     | optional; a description for editors and tools, in Markdown (*Documentation*, below)       |
| `from`    | data `schema` only; the key in the data, when it differs from the declared name           |
| `accept`  | `file` only; a list of media types (`application/pdf`, `image/*`) and extensions (`.pdf`): the files the component takes |
| `read`    | `file` only; `true` (the default) or `false`: whether the component reads the file's contents or only shows it and offers it to the reader |

- **`json`** takes any value JSON has: `null`, a boolean, a number, a string, a list or a map, nested as deep as they come; a component that works on any data (a query over it, a viewer of it) declares it, since `array` and `object` each take one shape. Frontmatter's values, whether YAML or TOML, a data file's records and remote data are values of it as they are, with nothing to declare: `input=(md.doc.releases)`, `input=(md.data.weather)`. An expression gives it any value, as CEL's JSON mapping writes it, but a host's object, which is never passed whole (section 8.6). In expressions it is `dyn`.
- **`file` and `url`** take a destination, written as a link's is: a relative path, an `https:` or `http:` URL, or a URL of a scheme the host names as its own (section 15); any other is F009. A `file` param names a file the component draws from or offers to the reader (a tab, a PDF, an attachment): the component receives the file, never its address (section 7.4). A `url` param names a page the component shows in a frame of its own (a web page): the component receives the address. Both are resolved as section 8.6 resolves relative paths and marked in the expanded tree (section 12.3), and a remote one is asked about as a remote image is (section 15, *Privacy*). The processor never reads a file param's file: rendering gets it (section 7.4). A processor that has the document's files, as a command line or an editor's language server does, reports a relative `file` destination that names no file as W134, so a mistyped path shows where it is written. Neither has a default: a default is F009, since a pack's own file is the pack's to use without a param. `input<file>` and `input<url>` are F037: a file is never an input's value. In a `compmd` definition, a `file` or `url` param is its destination, a string the body uses or passes on, checked as above; it came from the caller, so `:: guitar-tab[{{title}}]{src=(src)}` in a pack's `song` gives `guitar-tab` the caller's file (section 8.6).
- **What a file param takes.** `accept` lists the media types and extensions the component takes, as HTML's file input does; a file of another type is not given to it (section 7.4). `read: false` says the component only shows the file and offers it, so it gets the file's details but never its contents. `accept` or `read` on any other type, or not a list of strings and a boolean, is W127, at the value, and the key is ignored.
- A param without a default is required, unless its type ends in `?` (optional, no value).
- **An enum may be optional too:** `level: L | M | H | Q?` takes `L`, `M`, `H` or `Q`, or no value; the `?` applies to the whole enum, not to its last member.
- A type that isn't in the grammar, such as a misspelt `numbr`, is F037, reported at the type name, inside `input<…>` too. The declaration is kept, but its type is `dyn`: it takes any value and checks none, so the one mistake gives one diagnostic, not one at each use. A single name is never an enum, which has at least two members.
- `input<enum>` binds an input of any enum type, whose members the component reads as its choices (`select-input`, section 8.7); `input<a | b>` binds only an input of that enum.
- Enum members are names, written without quotes, so every short form is a valid YAML string. A member with spaces needs the whole declaration quoted (`status: '"to do" | done = done'`).
- A short form whose default contains `: ` (a JSON object, some strings) isn't valid YAML; use the long form.
- A short form's default is one param value (section 3.1), so an unquoted one ends at its first white space. Text after it is F011, reported where that text starts, with a fix that quotes the whole default (`book: string = "Klara and the Sun"`); the default is what comes before the white space.
- `slots` lists slot names; `default` names the default slot. A component with no `slots` key takes no body: using it as a container is F018. `slots` may instead be a mapping from slot name to options, for template slots (section 7.5) and slots' docs: `slots: {default: {each: rows, as: as}, footer: {doc: A line under the text.}}`.
- `headings` is `relative` (the default) or `absolute`: whether headings in a `compmd` definition's body are shifted to fit where it is used (section 7.2).
- `print` is `drawn` (the default) or `fallback`, for a host-language component: what a use of it shows on paper (section 14). `fallback` is for a component that means nothing there, an interactive map or a video: each use prints its fallback (section 4.5) instead of the component. Any other value, or `print` in a `compmd` definition, whose Markdown prints as it renders, is W122, and the component prints as drawn.
- `renders` is a language, or a list of languages that are names of one (`[mermaid, mmd]`): the component is also a code renderer for them (section 7.7). It has a required `string` param `code`, which holds the block's text, without declaring it. A signature MAY declare `code` to document it, but only as a required `string` with no default (F009 otherwise). A code renderer has no `slots`.
- A `name` param is a bare value that must be a CEL identifier and is never evaluated: the name a template slot binds. A `name` param given an expression or anything but an identifier is F009. There is no `expression` type: any param accepts `(…)`, and its type says what the value is, not how it's written.
- A `compmd` definition's body MAY invoke other components, including built-ins. Direct or indirect recursion is F019. A code block a code renderer renders invokes it (section 7.7), so a body that leads back to its component through such a block recurses too.
- **Documentation.** `doc` on a signature describes the component; `doc` in a param's long form describes the param, and `doc` among a slot's options (with `slots` as a mapping) describes the slot. Each is Markdown (CommonMark and GFM), which a processor doesn't process and a tool shows as written: an editor's hover, completion and signature help. `examples` is a list of CompMD sources, each processed as an example (section 7.8) in which the components of the document that holds the signature, those it defines and those it imports, are named as they are there, as if the example had imported them all: so an example of a pack's `timeline` uses its `event` too. The example's own definitions and imports come first, and it is its own document otherwise: its frontmatter, `md.doc` and inputs are its own. A processor processes them with the document that holds the signature, not where the component is imported or used. Their diagnostics are that document's: for an example written as a literal block scalar (`|`), at their line and column in the signature; for one written otherwise, at the start of its value. A `doc` or a slot's `doc` that isn't a string, or an `examples` that isn't a list of strings, is W127, at the value, and the key is ignored: documentation never changes what a component does.
- **How tools list it.** `parent` names the component this one is meaningful only inside, as `tab` is in `tabs` and `event` in `timeline`: a list of components gives it no entry of its own and names it on its parent's, and an editor offers it only inside its parent. A use of it that isn't inside a use of its parent, at any depth, in the document's body, is W129, and it renders as it would anywhere; a use in a definition's body is checked where the definition is used. `category` is the component's own category, when it differs from its pack's, a label as a pack's is (*CompMD packs on a registry*, section 2). `keywords` is a list of words a search finds the component by, besides its name and `doc`; a tool shows them nowhere else. A `parent` that isn't a string, a `category` that isn't such a label, or `keywords` that isn't a list of strings is W127, at the value, and the key is ignored.

```yaml
doc: A box with an image on top, then what you write in it, then a footer.
slots:
  default:
    doc: The card's text, its title a heading at the level your document needs.
  footer:
    doc: A line under the text, such as a link to read on.
examples:
  - |
    ::: card
    ### The harbour at dusk

    A walk along the old quay, an hour before the boats come in.

    :: #footer
    [Read the walk](harbour.comp.md)
    ::: /card
```

### 7.4 The host contract

A processor that renders HTML runs a host-language component through one contract, whatever its framework. Processors for other outputs render its fallback (W102).

```ts
mount(target: Element, context: {
  params: Record<string, unknown>,        // validated against the signature, typed, with the defaults of those not given
  slots: Record<string, SlotItem[] | SlotInstance[]>, // each slot's content, by slot name ("default" too)
  set(param: string, value: unknown): void, // changes the input bound to an `input` param
  open(param: string, how?: "save" | "view"): void, // offers the reader the file of a `file` param, on the reader's click (below)
  expand(on: boolean): void,              // shows the box over the window, or back, on the reader's click (below)
  expanded: boolean,                      // whether the box shows over the window (below)
  frame(url: string, allow?: string[]): void, // shows a page in the box: a permissive component's at once, a strict one's once the reader confirms it (below)
  fallback: { text: string; element: Element }, // the invocation's fallback, as plain text and rendered
  headingLevel: number,                   // the level the component's top heading should have (section 7.2)
  scheme: "light" | "dark",               // the colour scheme the component is shown in (below)
  fit: { mode: "contain" | "cover" | "fill", x: 0 | 0.5 | 1, y: 0 | 0.5 | 1 }, // how a drawing sits in the box (below)
  type: { family: string, size: number, weight: string, style: string, color: string, lineHeight: string, letterSpacing: string }, // the box's type (below)
  lang: string,                           // the box's language, a BCP 47 tag (below)
  fail(message: string): void,            // the component can't draw what it was given (below)
  busy(work: Promise<unknown>): void,     // the component is still drawing, until `work` settles (below)
  host?: unknown,                         // what the processor gives components of permissive and trusted packs (below); absent otherwise
}): { update?(params, slots): void; destroy?(): void }

type SlotItem = { element: Element; component?: { name: string; params: Record<string, unknown>; pending?: true } }
type SlotInstance = { value: unknown; items: SlotItem[] }   // a template slot: one per element (section 7.5)
```

- **The outer box is the processor's.** It creates `target`, applies the common params and `class`, `id`, `lang` and `dir` to it (the definition fence's or the signature fence's, overridden by the invocation's), and lays it out (section 9.2). The component owns what is inside `target` and doesn't receive those params, but for `object-fit` and `object-position`, which it receives as `fit`.
- **A component fits its box.** It takes the inside of its box (the box less its border and padding): its width, and its height when the box has one (from `height`, `aspect-ratio`, `fill`, or a layout that stretches it, as a grid row does); a box with no height is as tall as the component's natural height at that width. A drawing with an aspect ratio of its own (a QR code, an image, an SVG with a `viewBox`) sits in the box as `fit.mode` says: `contain`, as large as fits, its ratio kept; `cover`, the box filled, its ratio kept, the rest cropped; `fill`, stretched to the box. Where a drawing smaller or larger than the box sits is `fit.x` and `fit.y`, fractions of the space left over, from the left and from the top: the processor resolves `object-position`'s logical values with the box's direction, so `start` is `0` in a left-to-right box and `1` in a right-to-left one. A drawing with no aspect ratio (a chart, a map) fills its box whatever `fit` says, and content that flows (text, controls) ignores it. `fit.sized` is whether the author sized the box: `true` when the invocation or the fence gives the box `width`, `height`, `aspect-ratio` or `fill`, `false` when its size comes only from where it is (a column, a grid's cell). A drawing with a natural size of its own (a diagram laid out at a size, an image) SHOULD then keep it when it is larger than its box, which scrolls it, as `scroll` does (section 9.2), rather than shrink to its box's width, text and all; with `fit.sized`, it fits the box as `fit.mode` says. When `fit` changes, the processor sets it and calls `update`. A component SHOULD fit its box so, and SHOULD have no size or placement params of its own: an author sizes and places every component the same way, with the common params.
- **A component's text is in its box's type.** The type params (section 9.2), the box's own and those it inherits, reach the component two ways, both defaults it may ignore. What it draws with CSS inherits them from `target`; a processor that runs the component elsewhere than the page (a sandbox's frame) gives the frame's root the type the box shows, so what it draws there inherits it as it would in the page. And the context has it as values, `type`: `family`, `size` (in pixels), `weight`, `style`, `color`, `lineHeight` and `letterSpacing`, as CSS computes them, for a component that sets its text's type itself, as one that draws on a `<canvas>` does. When the box's type changes, the processor sets `type` and calls `update`.
- **A component writes in its box's language.** `lang` is the box's language, a BCP 47 tag, as HTML gives an element one: the use's `lang` param (section 5.1), or the document's `md.lang` (section 2.1), which the processor sets where it renders the document (section 12.3), or the language of where the document is shown; `en`, `md.lang`'s default, when none says. A component writes dates, numbers and names in it (`Intl.DateTimeFormat(context.lang)`), as the formatting functions write the document's (section 8.2). A processor that runs the component elsewhere than the page (a sandbox's frame) gives the frame's root the box's language, as it gives it the box's type. When the box's language changes, the processor sets `lang` and calls `update`.
- **A component's natural size** is its size when its box gives it none, as CSS sizes content: a drawing with an aspect ratio takes the width it is given and its height from the ratio, and is 300 pixels wide where nothing gives it a width either (in a row laid out by content, inline); a drawing with no aspect ratio is 300 by 150 pixels, as an HTML `iframe` or `canvas` is; content that flows is as tall as its lines. A drawing sized in script from its box SHOULD contain its size (CSS `contain: size`), so that what it drew last never counts as its natural size: otherwise a box stretched once never shrinks again.
- **Where a component runs is invisible to layout.** A processor that runs a component somewhere other than the document that lays it out (a sandbox's frame, section 15) MUST lay its use out as if it ran there: the box the same size, `target` the box's inside, the box's params applied once, and what the component draws the same size in the same place. Content larger than a box with a height is clipped at the box's edge, unless the box has `scroll` (section 9.2).
- **Inline styles apply in a component's box.** In the document `target` is in, a `style` attribute and a `<style>` element that the component, or a library it uses, writes apply as in any page, and a processor that renders HTML MUST provide that wherever it mounts a component: so a component styles and measures what it draws as in any page, and is written no differently for any host. A sandbox's frame provides it by its own policy (section 15). A host whose page refuses inline styles (a content security policy without `'unsafe-inline'` in `style-src`) keeps the components it would mount there in frames, by the trust level it gives their packs, or allows inline styles where they run; it SHOULD NOT loosen its page's policy only for them, since inline styles let markup injected into a page draw over it and send what it reads out.
- **Slots are rendered by the processor**, into elements the component places in its own DOM. Components inside a slot are mounted by the processor and stay live, whatever framework the parent uses.
- **A slot is a list of items**, one per top-level block (section 9.1): its element, and, when the block is a component, its name and params. A tabs component reads its tabs' labels from the items' params. A use of a component still on its way (section 4.5) is an item whose `component` has its name, no params, and `pending: true`. An item's element is a box the processor makes around the block, so a block placed by position (section 9.2) is placed in its item, whatever the component's own markup; the component sizes it.
- **An item's width is the component's to give.** An item is the nearest box of the block in it, so when that block uses breakpoints, the item is the box they follow and doesn't take its width from its content (section 9.3). A component that lays its items out by their content, such as a toolbar that puts them side by side, gives such an item a width. A processor can't check this, since only the component knows its layout.
- **Every slot is rendered up front**, including content the component hides; hiding is the component's own styling. A component may be laid out while hidden or at zero width, and SHOULD lay itself out again when it's resized.
- **Updates, not remounts.** When params or slots change (an input or data changes, section 8.5), the processor calls `update`; the component keeps its state. `destroy` is called before `target` is removed.
- **The colour scheme.** `scheme` is the colour scheme the processor shows the component in: `"dark"` when the box it renders into is dark (in HTML, its `color-scheme`, and the reader's preference where it allows both), `"light"` otherwise. When it changes (the reader's preference, the host's own theme switch, printing), the processor sets `scheme` and calls `update` with the same params and slots. A component that takes its colours at render, such as a diagram or a canvas chart, reads `scheme`, not the reader's preference, which may differ from the page's. A component styled with CSS needs neither.
- **A component that fails.** A component that finds it can't draw what it was given after `mount` or `update` returned (an asynchronous parse, a module loaded late) calls `fail(message)`. The processor reports W118 with `message`, and shows the fallback in `target`; until the next `update`, `target` is the processor's. Before that `update`, the processor empties `target` again, so a failure lasts until the params, the slots or the scheme change. `fail` is for input the component can't draw, not for a resource that may come back: a map whose tiles stop loading shows its own state and retries, rather than replacing a usable map with its fallback.
- **A component still drawing.** A component that draws after `mount` or `update` returned (a diagram drawn asynchronously, data it gets through `host`) calls `busy(work)` with a promise of that drawing, once for each. A processor that waits for its page to settle, to print it, to scroll to a link's target, or in a test, waits until every such promise has settled, fulfilled or rejected, or as long as it chooses. It shows nothing differently while a component is busy. A component that never calls `busy` has drawn when `mount` or `update` returns.
- **A component not drawn yet.** Until `mount` returns, or, for a component that runs somewhere other than the page (a sandbox's frame, section 15), until it reports that its `mount` returned, the processor shows the use's fallback in its box, as for a component on its way (section 4.5): a use whose code or frame is still loading reads as its fallback, never as a gap. The drawing then takes the fallback's place in one change, so the text around an inline use moves at most once. What a component shows after `mount` returned, while it is busy, is its own, as above.
- **A component that throws** while mounting renders its fallback, with W118, and is never mounted. One that throws while updating is treated as if it called `fail`: it is still mounted, and is updated again at the next change.
- **A component that throws later**, after `mount` or `update` returned (in an observer, a timer, a promise nothing handles): a processor that can tell which component threw, as one that runs each component in a frame of its own can, SHOULD report W118 with what it threw, once for each message until the next `update`. What the component shows stays: unlike a failure, its drawing may still be usable, and only the component knows what the error broke. A component that can't draw what it was given calls `fail`.
- **What a host gives permissive and trusted components.** A processor MAY give components from packs its configuration makes permissive or trusted (section 15) more than this contract, in `host`: an API to the host's data, events to the host. What `host` holds is the processor's, and it is the same at both levels, so a component written against it works whichever of the two its pack is given; a trusted component reaches what the processor's own code reaches anyway, so `host` gives it nothing more than a way to be written once for both. The trust level comes from the processor's configuration, never from a document. A document that uses such components works only in that host, as with names from ambient packs (section 6.3). A processor knows which component a call through `host` comes from, its pack and its use, from its own records, never from what the component says about itself, so it can name the component when it shows the reader what an action will do. Section 15 says what such components may do with it.
- **Accessible text.** A component that renders non-text content (a chart, a map, a canvas) SHOULD use `fallback.text` as its text alternative, for example `<svg role="img" aria-label="…">`, since the leaf's fallback is the sentence plain renderers show in its place. Only the component knows the role of its content, so the processor doesn't label `target`.
- **A file param's file.** For a `file` param (section 7.3), `params` holds the file, never its address: a web platform `File` (its `name`, `type`, `size`, and its contents through `arrayBuffer()` and `text()`), or, for one declared `read: false`, its details, `{name, type, size, modified}`, `size` its length in bytes or `null` when the processor can't tell it (a server that gives no length, or an answer that is or may be compressed, whose length isn't the file's: in a browser, any answer from another origin, whose encoding a page can't see), and `modified` an ISO timestamp or `null`. The processor gets the file before `mount`, as it gets an image (section 15): a pack's file and the document's own from the host, one of the host's own schemes from the host, a remote one fetched once the reader allows its origin. For `read: false` it gets the details only, never the contents. Until every file param's file is there, the use shows its fallback, as a component not drawn yet does (below); `update` gets the new file when the param's value changes. A file's type is the media type its host or server gives, or its extension's; `accept` (section 7.3) checks it. A file that can't be had (missing, refused by its server, not of a type `accept` lists, or larger than the processor's cap for a read file, 25 MB unless the host sets another) is W133, and the use shows its fallback; a file the reader hasn't allowed the origin of shows the fallback with a way to allow it, with no warning, as an image does. An optional `file?` param given no value is `null`. A `url` param's value is the address, resolved (section 12.3): a component shows it in a frame of its own, which a strict or permissive component asks for with `frame` (below) and a trusted one makes itself (section 15). A strict or permissive component gets it at once, since it fetches nothing from it, a page in its box being the processor's to open; a trusted one gets it once the reader allows its origin.
- **Offering a file.** `open(param)` offers the reader the file of a `file` param of the use, as the browser offers a download (to save it, or to show it in its own viewer). `how` says which the reader asked for: `"save"`, a download of the file under its name; `"view"`, the file opened as a link to it would be, in the browser's own viewer for a type it shows (a PDF, an image), as a link to a remote file is offered (section 15, rule 4). Without `how`, the processor chooses. The processor saves or opens it from where it is, never from the component's copy, so a file declared `read: false` is offered as any other, with no cap of the processor's. It acts only on a reader's click in the component's box, and only for a `file` param of that use; any other call is ignored. A component that offers files (an attachment) calls it from its button; one with a Download and an Open button calls it with `"save"` and `"view"`.
- **Expanding the box.** `expand(true)` shows the component's box over the whole window, as the box's `expand` control does (section 9.2), and `expand(false)` puts it back in its place in the page. The processor acts only on a reader's click or key press in the component's box; any other call is ignored. The reader puts it back with the processor's own means too (in a browser, Escape and the back gesture), which a component with its own button doesn't have to offer. While the box shows over the window, `expanded` is `true` and the box has the window's size, the component's inside scaled by nothing; when it changes, the processor sets `expanded` and calls `update` with the same params and slots. A component with an Expand button of its own calls `expand` from it, rather than asking its author for `controls`, and lays itself out for the room it has while `expanded`: a document's preview as tall as the window. On paper the box prints in its place, as a box expanded by its control does.
- **Showing a page in the box.** `frame(url, allow)` asks the processor to show the page at `url` in the component's box, in the component's place: a provider's player, which an embed asks for as it draws. `allow` names the browser features the page may use, from `encrypted-media`, `fullscreen`, `picture-in-picture`, `clipboard-write`, `web-share`, `accelerometer` and `gyroscope`; the processor drops any other, `autoplay` always, so the page plays only when the reader presses its own button. For a component of a permissive pack, the processor shows the page at once, at an `https:` or `http:` URL of an origin the configuration gives that pack (section 15). For a strict component, at an `https:` URL, it first shows in the component's place a question of its own with the page's full URL, and shows the page only on the reader's confirmation there, which the component can't give (section 15). On any other call, on a reader's click or key press in the component's box, it shows in the component's place a line of its own and the use's fallback, never the URL the component gave; with no such click it ignores the call. The page, the question or that line stays until the use changes (its params, its slots, or an input a param is bound to) or its code does; then the processor puts the component back, which it kept as it was, and calls `update`.
- **Changing an input.** A param declared `input<type>` (section 7.3) is bound to an input by the document (`selected=region`): the component receives the input's current value, and `set("selected", value)` changes the input, checked against its type, after which the processor renders again (section 8.5). `set` on any other param, or during `update`, is refused. Components have no other outputs in version 1.

```md
:: chart[Sales by region] {rows=(md.data.sales) selected=region}
:: table[Sales] {rows=(md.data.sales.filter(s, md.input.region == "" || s.region == md.input.region))}
```

Clicking a bar calls `set("selected", "eu")`; the table renders again with the rows for `eu`.

### 7.5 Template slots

A template slot is rendered once per element of an array param, with a name the author picks for the element. It lets a component decide where each record's template goes: a board that groups cards by status, a calendar that puts each event in its day.

```yaml
# the board's signature
params:
  rows: array
  by: string
  as: name
slots:
  default: {each: rows, as: as}
```

```md
::: board {rows=(md.data.tasks) by=status as=t}
**{{t.title}}**, due {{t.due}}
::: /board
```

- `each` names an `array` param and `as` a `name` param of the same component. The processor renders the slot once per element, up front, with the element bound to the name the author gave (`t`) and `md.loop` bound as in `each` (section 8.3).
- The name is chosen at the call site, so the slot content resolves it like any of the caller's names (section 6.3).
- A host component receives the slot as a list of instances, `{value, items}`: the element and its rendered template (section 7.4). In a `compmd` definition, `{{md.slot}}` places all instances in order.
- One template slot iterates one array. A table with a template per cell is a component that takes `rows` and `cols` and renders cells itself.
- A computed value per element is computed in the data first, with CEL's `map`: `rows=(md.data.tasks.map(t, {"task": t, "lane": t.due < md.today() ? "late" : t.status})) by=lane`.
- Plain renderers show the template once, like `each`'s (section 14).

To repeat a component once per record in order, no template slot is needed: put the component inside `each` (section 8.3).

### 7.6 Bindings

A binding maps the host contract to one framework.

| Binding | Language, `runtime` | Default slot | Named slots | Items, instances, `set`, `fallback`, `headingLevel`, `scheme`, `fit`, `type`, `fail`, `busy`, `host` |
| --- | --- | --- | --- | --- |
| React | `jsx`, `tsx`; `react@19`, `preact@10` | `children`, a node that places the slot's elements | a prop of the same name, the same kind of node | a `compmd` prop: `{slots, set, fallback, headingLevel, scheme, fit, type, fail, busy, host}` |
| Svelte | `svelte`; `svelte@5` | the `children` snippet | a snippet prop of the same name | a `compmd` prop: `{slots, set, fallback, headingLevel, scheme, fit, type, fail, busy, host}` |
| Plain | `js`, `ts`; none | `slots.default` | `slots.<name>` | the context, as in section 7.4 |

In the React and Svelte bindings, params are props of the same name (a param with `-` in its name becomes camelCase: `align-items` is `alignItems`; so does a named slot's prop: the slot `side-panel` is `sidePanel`), and the binding implements `mount`, `update` and `destroy` with the framework's own mounting. In the plain binding the default export *is* `mount`, with the context of section 7.4, and params keep their names:

```js
export default function mount(target, { params, fallback }) {
  const chart = drawChart(target, params.rows, fallback.text);
  return { update: (next) => chart.update(next.rows), destroy: () => chart.remove() };
}
```

**Runtimes.** A binding's runtime is the framework at the major version its `runtime` names: React 19 with React DOM, Preact 10, Svelte 5. The processor provides it, one copy for all the components it runs together (two copies of React break its hooks), so a component's code imports it by the framework's own module names (`react`, `react/jsx-runtime`, `react-dom/client`, `svelte`, …) and never bundles it. Which minor version a processor has, and which of the framework's modules, is the processor's to say, in the runtimes and libraries it states it has (its configuration); a processor SHOULD keep its runtimes at a recent minor version. A processor without a runtime renders its components' fallbacks with W102 (section 7).

**What component code may import.** A host-language component's code, in a fence, in a file or built, imports only:

- its binding's runtime;
- a library the processor offers (section 6.3), by its npm name;
- a library its pack names in `peerDependencies`, which the processor provides (section 6.4);
- in a built module, its own files in its pack, by relative path.

Anything else resolves nowhere. Such an import, a compile error, and a built module whose file doesn't match its hash are W121: the component renders its fallback.

**Compiling source.** A processor that runs a component from its source compiles it as its binding says:

- **React:** JSX and TSX with React's automatic runtime, imported from `react/jsx-runtime`; TypeScript's types removed.
- **Svelte:** with Svelte 5's compiler, for the client.
- **Plain:** `js` runs as written; `ts` has its types removed.

Imports in source are bare names, as above. A relative import in source (`./helpers.js`) is W121, since source has no place in a pack to resolve from. Where and how a processor compiles (in a sandbox, on a server, ahead of time) is its own choice.

### 7.7 Code renderers

A **code renderer** is a leaf whose signature also names a language with `renders` (section 7.3): it renders the code blocks of that language in documents that can name it, as well as being invoked as a leaf. A document writes the block as it would anywhere, so a plain renderer shows the code, and GitHub draws a Mermaid diagram itself.

````md
```compmd component=mermaid signature
renders: [mermaid, mmd]
params:
  theme: default | dark | neutral = default
```
````

````md
---
md:
  import:
    - from: "@acme/diagrams@1"
      names: [mermaid]
steps: [Draft, Review, Published]
---

```mermaid {theme=dark alt="Draft, then review, then published"}
graph LR; Draft --> Review --> Published
```

:: mermaid[Our process: draft, review, published] {code=("graph LR; " + md.doc.steps.join(" --> "))}
````

- **Which form.** Source in a language that exists outside CompMD, which a reader of the plain Markdown should see as source, is a code block. Source computed from data or inputs is the same component as a leaf, its source as its `code` param, since a code block is never interpolated (section 8.1).
- **The block's text** is the `code` param. The block's info string gives the other params, as a param list after the language (section 3); giving `code` there too is F017. The component can't tell the two forms apart, and the host contract is the same (section 7.4). It isn't told the block's language: the names in a list are names of one language.
- **Resolution** is by the block's language (section 6.3). A block whose language no code renderer renders stays a code block, with no diagnostic, since most code blocks are just code.
- **A box.** A rendered block has an outer box, as a leaf does, so the common params apply (section 9.2).
- **The text alternative** is `alt`, which every rendered block accepts, as every component accepts `class` and `id`; it is the component's `fallback.text`. A rendered block without `alt` is W101, as a leaf without fallback text is. In the body of a `compmd` definition that renders the block, `md.fallback` is the `alt`, else the block's code, as text (section 7.2), so `:: score[{{md.fallback}}] {tex=(code)}` gives the leaf it calls the block's text alternative.
- **The fallback** is the code block itself (section 4.5).
- **What shows** is `render`, which every rendered block accepts, as it accepts `alt`: `render=output`, what the component draws (the default); `render=source`, the code block alone; `render=both`, the code block, then what the component draws, in the block's one box, to which the common params apply. A bare value only: `render=(…)` is F009, since what shows is decided as the document is written, and so is a value that isn't one of the three.
  - With `source`, the component isn't run and the block needs no `alt` (no W101); its other params are still checked against the signature, so switching it to `output` brings no new diagnostics.
  - With `both`, the code comes first and what it draws below it. `alt` is still the drawing's text alternative (W101 without it). When the component can't run (section 4.5), the code shows once: the drawing's fallback is the code block that is already there.
  - On screen, a processor may keep a `both` block's code hidden until the reader asks for it, behind a control in its place that names it (informative). Printed, the code shows (section 14).
  - Like `alt`, `render` is the processor's: the component never gets it, and a code renderer's signature can't declare it (F013).
- **Its controls.** A rendered block's box has the `zoom` and `expand` controls (section 9.2) unless it says `controls=false` or names others: a diagram or a drawing of code is what a reader zooms into. With `render=source` it draws nothing and has none; with `render=both` they are its drawing's, not its code's.

  ````md
  ```mermaid {render=both alt="Draft, then review, then published"}
  graph LR; Draft --> Review --> Published
  ```
  ````
- **Blocks only.** CommonMark gives a code span no language, so a code renderer renders no inline code.
- Math is not a code renderer: a ` ```math ` block is display math in every processor (section 2.3), and a code renderer for `math` is never used.

### 7.8 Examples

A ` ```compmd ` block that isn't a definition (no `component=`) is CompMD source shown as a code block. With `render=output` or `render=both` it is an **example**: its text is processed as a `.comp.md` document of its own, and what that renders shows in the block's place, after the code with `both`, as for a code renderer (section 7.7). A post or a guide about CompMD shows its source and what it makes from one block.

````md
```compmd {render=both}
---
rating: 4
---
Rated :value[4 of 5]{of=(string(md.doc.rating) + " of 5")}.
```
````

- **`render`** is `source` by default, unlike a code renderer's `output`: a ` ```compmd ` block is source unless it says otherwise. Its param list takes `render`, the common params, `class` and `id`, which style the example's box (section 9.2); any other key is F008. An example takes no `alt`: what it renders is content, read as it is.
- **Its own document.** An example is a document as an imported one is (section 6.3, *scope is lexical*): its frontmatter is its own, so `md.doc` is the example's keys and its `md` key gives its version, imports, data and inputs; without frontmatter it is a version 1 document with none. Nothing of the document it is in reaches it: not its `md.doc`, imports, data, inputs or definitions. Its definition fences define components for it alone. Its imports and data paths resolve from the place of the document it is in, and load under that document's permissions and trust levels (section 15).
- **Its inputs are its own.** They start at their defaults; values given to the processor (section 8.7) are the document's, not its examples'. Its input components change its inputs, and the processor renders the example again.
- **Its diagnostics are the document's**, at their place in the block: a line and a column of the document, counting the fence's indentation. Strict mode fails on them as on any (section 10.1); a document that shows a broken example on purpose writes it with `render=source`.
- **One level.** A ` ```compmd ` block inside an example shows its source, whatever its `render` says (W123).
- **Degradation.** A plain renderer shows the code block (section 14). Plain text gives the code once. Printed, `both` prints the code, then the example; `output` the example.

### 7.9 Functions

A **function** is a name an expression (section 8.2) calls, with typed params, a type it returns and a body, the body one expression. A document defines one as it defines a component, in a ` ```compmd ` fence, with `function=<name>` instead of `component=`:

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

- **The header** is YAML, as a signature is (section 7.3), with `params`, `returns` and `doc`, and nothing else: no `slots`, no box, no param list after the info string. `params` takes the declarations of section 7.3 and CEL's types: `int`, `timestamp`, `duration`, `list<T>` and `map<T>` (a map from strings to `T`), `T` any of these types. `returns` is required, one such type. `doc` is Markdown, as a signature's. A key the header doesn't take, or `returns` missing, is F009 at the key or the fence, and the function isn't defined.
- **The body** is one expression in the profile of section 8.2, after `---`, over the function's params, which may call the profile's functions and other functions the document can call, below. It sees nothing else: not `md.doc`, `md.data`, `md.input`, `md.loop`, `md.lang`, `md.tz` or `md.tzdb`, and it calls none of `md.now()`, `md.today()`, `md.dateOf` and `md.startOf`, nor a formatting function without a locale (section 8.2, *Pure expressions*): a function gives the same result for the same arguments wherever it is called, and what it needs is a param.
- **Checked when defined.** The body is checked against the params' types, and its type against `returns`; a mismatch, or any other error in it, is F024 at the body, and the function isn't defined. A call to a function that isn't defined is F024 (*unknown function*).
- **Its name** is a CEL identifier in lower camel case (`[a-z][A-Za-z0-9]*`), written alone: the fence never names a namespace, which comes from where the function is imported (below). A name that isn't one is F009, at the name. Two functions of one document with one name, or a function named as a CEL reserved word, a function of the profile (section 8.2) or a macro, is F013, the second, or the function, not defined.
- **Calls only.** A function is called with its arguments in parentheses, `qr.wifiEscape(md.doc.network)`, never as a method on its first argument (`md.doc.network.wifiEscape()`), so a method call is always the profile's. A namespaced call is the function even where a variable has the namespace's name, so such a variable's fields can be read (`math.total`) but its methods can't be called: an `as` name, a `compmd` definition's param or an input named as a namespace the document has, an import's or an extension's (section 8.2), is W132, at its declaration.
- **Termination.** A function's calls, through any number of functions, never lead back to it: the call that closes a cycle, recursion included, is F039, and the function holding it isn't defined. So every call ends. A call's work counts against the bound of the expression it is in (section 8.2, *Bounded evaluation*), each step of the body as a step of that expression.
- **Lexical scope.** A function's body calls functions as the document it is defined in calls them (section 6.3, *scope is lexical*): an imported function's body calls its own document's functions by their names alone, whoever imports it.

**Where a function comes from.** An expression calls:

- **the document's own** functions by their names alone, `slug(md.doc.title)`. No import names them, and they never clash with an import's, which are always namespaced.
- **an import's** functions by the import's namespace, a dot and their names, `qrCode.wifiEscape(text)`. The namespace of a pack is its name after its scope (`@comp-markdown/qr-code` is `qr-code`), and that of a document imported by path its file name without `.comp.md` and without a trailing `-functions` (`text-functions.comp.md` is `text`), in lower camel case: each `-`, `.` or `_` and the letter after it become that letter in upper case, so `qr-code` is `qrCode`. The import's `as` names another (`as: qr`, section 6.1). A namespace that isn't a CEL identifier needs `as` (F009 at `from`), and `md` is never one (F013).
- **`@compmd/core`'s** functions as `md.`: core is the pack whose namespace is `md`, which every document has, as it has core's components, and never imports or renames. No document exports into it: a function defined in a document is never in `md.`.

A file of functions is a `.comp.md` document holding only function fences, named for what it holds (`text-functions.comp.md`); it reads in any Markdown viewer as their code and docs. There is no file format of functions of its own.

**Core's functions.** `@compmd/core` declares each of its functions with a fence, as it declares its components: one written in CompMD with its body, and one the processor implements with a **function signature**, a fence with `signature` after the name and no body (```` ```compmd function=encodeUriComponent signature ````), as a component the host implements has a signature fence (section 7.1). A document can't tell which it calls. Only `@compmd/core` has function signatures: in any other document, a function signature is F009, at `signature`, and the function isn't defined, since no processor implements it.

**A processor that doesn't know a function** (one older than the document) reports F024 where it is called; the expression's use falls back as any failed expression's does (section 10.3), and nothing else in the document changes.

**Degradation.** A plain renderer shows a function fence as a code block of the header and the body. A CompMD processor removes it from the rendered output, as it removes a definition.

## 8. Interpolation, expressions and control flow

### 8.1 Interpolation

`{{path}}` inserts a value. It works in document bodies and in `compmd` definition bodies, and values come only from the names in this table.

| Path            | Available in            | Value                                        |
| --------------- | ----------------------- | -------------------------------------------- |
| `md.doc.<key>`    | everywhere              | an author's frontmatter key (section 2.1)    |
| `md.version`, `md.lang`, `md.tz` | everywhere | the document's version, language and time zone (section 2.1) |
| `md.tzdb`         | everywhere              | the release of the tzdb the processor carries, such as `"2026f"`, which a pure expression's named time zones are read from (section 8.2) |
| `md.data.<name>`  | everywhere              | a data import (section 8.6)                  |
| `md.input.<name>` | document bodies         | an input's current value (section 8.7)       |
| `<param>`       | `compmd` definition bodies | the invocation's param value or its default  |
| `<as name>`     | inside `each` and template slots | the current item (sections 7.5, 8.3) |
| `md.loop.<field>` | inside `each`           | iteration info (section 8.3)                 |
| `md.slot`         | `compmd` definition bodies | the default slot's rendered content          |
| `md.slot.<name>`  | `compmd` definition bodies | that named slot's rendered content, or empty |
| `md.fallback`     | `compmd` definition bodies of leaves and inline components | the invocation's fallback, rendered; its plain text in an image's alt; a rendered code block's `alt`, else its code, as text (sections 7.2, 7.7) |

In a definition's expressions, `md.slots.<name>` is whether the caller gave that slot content (section 7.2).

Everything CompMD provides, variables and functions, is under the `md.` namespace; other names are chosen by authors (params, `as` names and inputs). Authors cannot declare the name `md` (F013).

**Form.** `{{`, optional spaces, a path, optional spaces, `}}`, on one line. A path is names joined by `.`, each a CEL identifier (`[A-Za-z_][A-Za-z0-9_]*`); v1 has no expressions, operators, indexes or filters. A param or a slot named with `-` is written with `_` (section 5.1); data keys that aren't identifiers are renamed in the data import's `schema` (section 8.6).

**Where.**

- In text, in fallback text, in an image's alt text, in link and image destinations and link reference definitions, in quoted param strings (`title="Step {{n}}"`), and in data `from` values (section 8.6). Unquoted param values take expressions instead (section 8.2).
- Interpolation is recognized like a code span: before emphasis and links, so `*{{a*}}` is not an interpolation.
- Never in code spans or code blocks, except in `compmd` definition bodies.
- Never in raw HTML: `<img src="{{md.doc.logo}}">` stays literal. Use Markdown instead, `![logo]({{md.doc.logo}})`, which gets `urlParts` and the URL scheme rule below.

**What it inserts.**

- In text, the value as text, never re-parsed as Markdown; the renderer escapes it for its output. Slot values are inserted as rendered content.
- Values that aren't strings are written as in this table. Formatting for readers (separators, currencies, date styles) is always explicit, with `:value` and a formatting function (section 8.4).

  | Value       | Written as                                                         |
  | ----------- | ------------------------------------------------------------------ |
  | number      | as JavaScript's `String(n)` writes it: the shortest form that reads back as the same number, `12.5`, `3`, `0.1`; with an exponent below 10⁻⁶ and from 10²¹ up, `1.5e-7`, `1e+21`; and `NaN`, `Infinity`, `-Infinity` |
  | boolean     | `true`, `false`                                                    |
  | `null`      | nothing                                                            |
  | date        | as stored: `2026-10-21`                                            |
  | timestamp   | RFC 3339 in UTC: `2026-10-21T10:00:00Z`                            |
  | map with a string `name` | its `name`: a record that stands for something (a person, a linked record) reads as its name, `{{md.doc.author}}` as `Ursula K. Le Guin` |
  | list, other map | not written: F024. Use `each`, or `:value` with `join`         |
  | optional    | its value, written by this table, or nothing when it is none (section 8.2) |
  | a host's object | not written: F024. Show one of its fields (section 8.6)         |
- In link and image URLs, characters not allowed in a URL are percent-encoded; `/`, `?` and `#` are kept. Interpolation never produces a URL's scheme: when an interpolation comes before the URL's first `:`, `/`, `?` or `#` as written (`{{md.doc.site}}/about`, `java{{md.input.s}}`), the result MUST be a relative URL or use `https:`, `http:` or `mailto:`. Otherwise the link's text is rendered without the link, with W109. A scheme written before the interpolation (`app:notes/{{id}}`) is the author's, and is checked as any written URL is (section 15).
- In quoted params, the value as text inside the string.
- A heading's anchor is made from its expanded text (section 12.3).

**Errors.**

- An unknown path is F014. Its message suggests `\{{` or a code span, since prose that mentions `{{name}}` is read as an interpolation.
- `{{` followed by something that isn't a path (`{{ 1 + 2 }}`, `{{a b}}`) is literal text, with W106.
- `\{{` writes literal `{{`.

A `release.comp.md` file, CompMD by its extension, with only the author's frontmatter:

```md
---
version: "1.4"
---

Install RayPlay {{md.doc.version}} with `cargo install rayplay`.
```

### 8.2 Expressions

A param value written in parentheses, `name=(expr)`, is an expression in the **CompMD CEL profile**, a defined subset of the [Common Expression Language](https://cel.dev). Computation happens only in expressions on component lines, never in prose.

```md
:: badge[{{status}}] {tone=(status == "done" ? "success" : "neutral")}
::: box {class=("callout-" + kind)}
```

**Grammar.** The `value` rule in section 3.1 gains `expr = "(" cel-expression ")"`. The expression ends at the matching `)`, counting parentheses outside CEL string literals, and MUST fit on one line.

**Variables.** An expression sees the component's params (inside a `compmd` definition body), `md.doc` (the author's frontmatter of the document the expression is written in), `md.version`, `md.lang` and `md.tz` (section 2.1), `md.tzdb` (section 8.2), `md.data` (section 8.6), `md.input` (section 8.7), and inside `each` the `as` name and `md.loop`. Nothing else exists: there are no environment, device or network variables. `md.doc`, `md.data`, `md.input` and `md.loop` are qualified CEL identifiers, declared to the CEL environment as variables next to the `md.` functions. Besides the profile's functions, it calls the functions the document defines and imports (section 7.9).

**Types.** CompMD types map to CEL types as follows; expressions are type-checked against the declared param type.

| CompMD type                    | CEL type                                           | Notes                                                |
| --------------------------- | -------------------------------------------------- | ---------------------------------------------------- |
| `string`, enum              | `string`                                           | enum values are checked against the enum's members   |
| `number`                    | `double`                                           | also when the value has no fraction (`3`)            |
| `boolean`                   | `bool`                                             |                                                      |
| `date`                      | `string`                                           | an ISO 8601 calendar date, `"2026-10-21"`            |
| `array`                     | `list`                                             |                                                      |
| `object`                    | `map(string, dyn)`                                 |                                                      |
| `json`                      | `dyn`                                              | any value JSON has (section 7.3)                     |
| `length`, `space`, `color`, `tracks`, `areas`, `surface`, `border`, `radius`, `shadow`, `angle` | `string` | only `==`, `!=` and string concatenation are allowed; grammars in section 9.4 |
| a host's object type        | that type, by its identifier, with its fields      | declared by the host, never by a document (*Host objects*, section 8.6) |

**Numbers.** Every number from frontmatter, data, params and inputs is a CEL `double`. Integer literals, `size()`, `md.loop` fields, `md.daysBetween` and list indexes are `int`, as in CEL. The profile adds arithmetic and comparison between `int` and `double`, which gives a `double`: `p.price * 12` and `md.input.rate * 100 > 5` need no conversion. Everything else follows CEL: dividing two `int`s truncates (`size(rows) / 2` with 3 rows is `1`; write `double(size(rows)) / 2`), and a list index must be an `int` (`rows[int(md.input.page)]`). `string()` writes a `double` as interpolation does (section 8.1): `string(1e21)` is `"1e+21"`. Map keys of different number types match by value, as in CEL: `{1: "a"}[1u]` and `{1: "a"}[1.0]` are `"a"`, so `md.groupBy` on a field of whole numbers from data gives `int` keys.

**Dates and times.** A `date` is a string holding an ISO 8601 calendar date (`"2026-10-21"`), so dates from frontmatter, data and inputs need no conversion, and they compare correctly with `<`, `>=` and `==`. Times are CEL `timestamp`s and `duration`s, for the few documents that need a time of day. Data holding full timestamps (`"2026-10-21T10:00:00Z"`) compares with a date as strings, which works for ranges in one zone; for exact times, convert with `timestamp(s.at)`. The checker still knows a date from other strings: a value declared `date` (a param, an input, a data field) and what `md.today`, `md.dateOf`, `md.addDays` and `md.startOf` give have the type `date`, which is a `string` to every operator and function, so it goes wherever a string goes and a string goes where a date is asked for. A conditional whose branches are both dates is a date; one with a date and another string, or a date joined with text, is a `string`. A processor or a host that types an expression can so tell its result is a date, with nothing changed for the document.

**Profile.** The profile is exactly:

- **From CEL's standard definitions:** the operators, the conditional `?:`, the macros `has`, `all`, `exists`, `exists_one`, `filter` and `map`, and the functions `size`, `in`, `contains`, `startsWith`, `endsWith`, `int`, `double`, `string`, `timestamp` and `duration` with their `timestamp` and `duration` operations: arithmetic, comparison and the getters. A timestamp's getters (`getFullYear`, `getMonth`, `getDate`, `getDayOfMonth`, `getDayOfWeek`, `getDayOfYear`, `getHours`, `getMinutes`, `getSeconds`, `getMilliseconds`) read it in the time zone given, an IANA name or an offset such as `"+02:00"`, and without one, unlike CEL's UTC, in `md.tz`: `md.now().getHours()` is the hour of the render where the document is read. A duration's (`getHours`, `getMinutes`, `getSeconds`, `getMilliseconds`) count its whole units.
- **From CEL's strings extension:** `charAt`, `indexOf`, `lastIndexOf`, `lowerAscii`, `upperAscii`, `replace`, `split`, `substring`, `trim` and `join`, positions and counts in code points: `s.charAt(i)` is the code point at `i`, `""` at the end of `s`; `s.indexOf(t)` and `s.lastIndexOf(t)` are where `t` first and last starts, searching from or back from a position when one is given (`s.indexOf(t, i)`), `-1` when it isn't found, and an empty `t` is found where the search starts; `s.substring(start)` and `s.substring(start, end)`; a position outside `s`, or a start after the end, is an error. `s.replace(old, new)` replaces every occurrence, and `s.replace(old, new, n)` the first `n`, every one for a negative `n`. `s.split(sep)` gives every part, and `s.split(sep, n)` at most `n`, the last holding the rest, none for `0` and every one for a negative `n`; an empty `sep` splits into code points. `s.trim()` takes away Unicode's White_Space at both ends; `lowerAscii` and `upperAscii` change ASCII letters only; `l.join()` and `l.join(sep)` join a list of strings, an element of another type an error. And `format`, locale-free, with the verbs `%s` (a value as interpolation writes it, section 8.1), `%d` (an `int`), `%f` and `%.Nf` (a number with 6 or `N` decimals, rounded half to even), and `%%`: `"%.1f %s".format([7.5, "mi"])` is `"7.5 mi"`. Each verb but `%%` takes a width, the least number of characters it writes, padded with spaces before it, or with zeros after a `0` for `%d` and `%f`: `"%d:%02d".format([1, 5])` is `"1:05"`. The list holds one value for each verb; any other verb, or a value of another type, is F024.
- **From CEL's optional types:** `optional.of(v)` and `optional.none()`; `x.?field`, the field when the map has it and none otherwise, and `list[?i]` and `map[?key]`, the element or the key's value when there is one and none otherwise; on an optional, `hasValue()`, `value()` (an error without one), `orValue(v)` and `or(other)`; and the macros `optMap(x, e)`, `e` made optional, and `optFlatMap(x, e)`, `e` an optional itself, each none when the optional is. A select or an index on an optional reads its value, and is optional too: `md.doc.?author.name` is none when there is no author. A method isn't: `optMap` calls one on the value, `md.doc.?subtitle.optMap(s, s.size())`. The checker types them `optional(T)`; `.?` and `[?…]` read a field a record lacks as none, not an error. `optional.none()` takes its `T` from what it is joined with, the other branch of a conditional or a list's other elements, so `c ? optional.of(1.5) : optional.none()` is an `optional(double)`; on its own it is `optional(dyn)`. An optional goes only where an optional is asked for: `orValue` gives a value in its place, `md.doc.?subtitle.orValue("")`. A reading that may find nothing gives an optional, so finding nothing is never F024. A map or a list literal takes CEL's optional entries, `{?"rating": b.rating}` and `[?x]`: the entry is left out when the optional is none and holds its value otherwise, so `{"title": b.title, ?"rating": b.rating}` has no `rating` key for an unrated book. Interpolation and `:value` show an optional's value, or nothing when it is none (sections 8.1, 8.4).
- **Patterns:** CEL's `matches`, `text.matches(pattern)`, whether a part of `text` matches `pattern`, and `captures`, `text.captures(pattern)`, an `optional(list(string))` of the pattern's groups, in order, when the whole of `text` matches it (`""` for a group that took no part) and none when it doesn't: `"2026-10".captures(r"(\d+)-(\d+)")` holds `["2026", "10"]`. A pattern is in RE2's syntax, which every implementation can run in time linear in the text: no backreferences and no lookaround, `\d`, `\s`, `\w` and `\b` are ASCII, and `\p{…}` takes a general category by its abbreviation (`\p{Lu}`), a script (`\p{Greek}`) or `Any`. `\C`, a single byte, is left out. The pattern MUST be a string literal: it is checked, and compiled, when the expression is, and one that isn't RE2's is F024.
- **From CEL's common extensions**, named as in [cel-go](https://github.com/google/cel-go)'s extension libraries, where they come from, and meaning what this section says:
  - *bindings:* `cel.bind(name, value, expr)`, `expr` with `name` bound to `value`, evaluated once.
  - *lists:* `l.sort()` and the macro `l.sortBy(x, key)`, both stable, ascending, strings by code point, an error when the elements (or keys) are of two types (an `int` and a `double` are two), of a type without an order (a list, a map, `null`), or a `NaN`; `l.distinct()`, the first occurrence of each element, in order, elements equal as `==` says (`1` and `1.0` are one); `l.flatten()` and `l.flatten(depth)`, the lists in `l` replaced by their elements, as deep as `depth` (`1` without one), an error for a negative `depth`; `l.slice(start, end)`, the elements from `start` up to `end`, an error when either is outside the list or `end` is before `start`; `l.reverse()`; `l.first()` and `l.last()`, optionals, none for an empty list; and `lists.range(n)`, the `int`s from `0` up to `n`, an error for a negative `n`.
  - *math:* `math.round` (half away from zero), `math.ceil`, `math.floor` and `math.trunc` of a `double`, each giving a `NaN` or an infinity back as it is; `math.abs`, an error for the least `int`, whose opposite doesn't fit; `math.sign`, `-1`, `0` or `1` of the number's type, a `NaN` for a `NaN`; `math.isNaN`, `math.isInf` and `math.isFinite`; and `math.greatest` and `math.least`, of their arguments or of a list, numbers of any of the three types compared by value, the first of equal ones given, an error for an empty list or a `NaN`. Not the bit operations.
  - *strings:* `s.reverse()`, by code point, and `strings.quote(s)`, `s` as a CEL string literal: in double quotes, `\` and `"` escaped, and the control characters written `\a`, `\b`, `\f`, `\n`, `\r`, `\t` and `\v`; besides the functions above.
  - *two-variable comprehensions:* `all`, `exists` and `exists_one` with two variables, `transformList`, `transformMap` and `transformMapEntry`, over a list (an index and an element) or a map (a key and its value).
  - *regex:* `regex.replace(s, pattern, replacement)`, `regex.extract(s, pattern)` (an optional) and `regex.extractAll(s, pattern)`, each pattern a string literal in RE2's syntax, checked and compiled as `matches`' is (*Patterns*, above). In `regex.replace`'s replacement, `\1` to `\9` write a group's text and `\\` a backslash; any other `\`, or a group the pattern doesn't have, is an error. `regex.extract` and `regex.extractAll` take a pattern of one group at most (F024 otherwise) and give each match, or its group's text, leaving out a group that took no part or matched nothing.
  - *sets:* elements equal as `==` says: `sets.contains(a, b)`, whether `a` holds every element of `b` (true for an empty `b`); `sets.equivalent(a, b)`, whether each holds every element of the other, whatever their counts and order; and `sets.intersects(a, b)`, whether they share an element.
- **The CompMD functions** in the tables below.

The extensions' namespaces, `cel`, `lists`, `math`, `strings`, `regex` and `sets`, are namespaces as an import's are (section 7.9): `math.round(x)` is the extension's function even where a variable is named `math`, and a variable named as one is W132. It excludes protocol buffer messages and every other extension: the encoders, `bytes`, `type()`, `dyn()` and `uint()` among them. This section is what an extension's function does, not any implementation of it; conformance cases pin its edges (an empty list, a `NaN`, a negative range, a pattern that matches nothing). A host's object types (section 8.6) are CEL's object types without protobuf's parts: no type URLs, `Any`, enums or construction syntax.

| Function                    | Example                                         | Result                |
| --------------------------- | ----------------------------------------------- | --------------------- |
| `md.currency(n, code)`     | `md.currency(price * 10, "USD")`               | `"$120.00"`           |
| `md.number(n, digits)`     | `md.number(0.183 * 100, 0)`                    | `"18"`                |
| `md.date(d, style)`        | `md.date(md.doc.released, "long")`            | `"October 21, 2026"`  |
| `md.plural(n, one, other)` | `md.plural(count, "item", "items")`            | `"items"`             |
| `md.plural(n, forms)`      | `md.plural(n, {"one": "файл", "few": "файла", "many": "файлов", "other": "файла"})` | the form for `n` |
| `md.parseNumber(text)`     | `md.parseNumber(" 7.5 ").value()`             | `7.5`; an `optional(double)`, the number `text` writes, trimmed, when it is `-?digits(.digits)?` with an exponent or not, and none otherwise (`1,000`, `7,5`, `NaN`), in every language |
| `md.parseNumber(text, locale)` | `md.parseNumber("1.234,5", "de-DE").value()` | `1234.5`; an `optional(double)`, the number `text` writes as `locale` writes numbers (below) |
| `md.parseDate(text, locale)` | `md.parseDate("21.10.2026", "de-DE").value()` | `"2026-10-21"`; an `optional(date)`, the date `text` writes in ISO or as `locale` writes short dates (below) |
| `md.today()`               | `md.today()`                                   | the render date, a `date` |
| `md.now()`                 | `md.now()`                                     | the render time, a `timestamp` |
| `md.dateOf(t)`             | `md.daysBetween(md.dateOf(timestamp(md.doc.created)), md.today())` | the `date` of a `timestamp` in the render's time zone (`md.tz`) |
| `md.addDays(d, n)`         | `md.addDays(md.today(), -7)`                  | a `date`              |
| `md.daysBetween(a, b)`     | `md.daysBetween(md.today(), md.doc.launch)`  | an `int`, negative when `b` is before `a` |
| `md.startOf(d, unit)`      | `md.startOf(md.today(), "week")`              | a `date`; `unit` is `"week"`, `"month"` or `"year"` |
| `md.encodeUriComponent(text)` | `"https://example.org/join?team=" + md.encodeUriComponent(md.doc.team)` | `text` percent-encoded as one component of a URL: its UTF-8 bytes, all but `A`–`Z`, `a`–`z`, `0`–`9` and `- _ . ! ~ * ' ( )`, each as `%` and two upper-case hex digits, as JavaScript's `encodeURIComponent`; never an error |

| List function             | Example                                            | Result                       |
| ------------------------- | -------------------------------------------------- | ---------------------------- |
| `md.sum(list)`           | `md.sum(md.data.sales.map(s, s.amount))`         | a number; `0` for an empty list |
| `md.groupBy(list, field)` | `md.groupBy(md.data.sales, "region")`           | a map from each value to its elements, in order |
| `md.list(list)`, `md.list(list, "or")` | `md.list(md.doc.contributors)` | `"Ana Lima, Kenji Sato, and Priya Nair"`, joined by the locale's list pattern (`"or"`: alternatives) |

- To sort, reverse, cut or deduplicate a list, or take its least or greatest number, use CEL's list and math extensions (above): `md.data.sales.sortBy(s, s.amount).reverse().slice(0, 5)`, `math.greatest(md.data.sales.map(s, s.amount))`. Strings sort by code point, not by locale, so output does not depend on locale data.
- `md.list` writes each element as interpolation writes a value (section 8.1), so a list of records with a `name` gives their names: `md.list(md.doc.authors)` is `"Ana Lima and Kenji Sato"`.
- `md.today()` and `md.now()` read the render context (section 8.5): every call within one render returns the same value. `md.today()` is the date in the render's time zone (`md.tz`).

**Locale.** The formatting functions (`md.currency`, `md.number`, `md.date`, `md.plural`, `md.list`) and the first day of the week in `md.startOf` follow `md.lang` (section 2.1), which defaults to `en`, with the locale data of a recent [CLDR](https://cldr.unicode.org) release. The spec doesn't pin a release, so processors can use their platform's data: output in other languages may differ slightly between processors, and between a processor's versions as CLDR's data changes, in a minor version too. A document doesn't depend on the exact text a formatting function gives: it shows it, and compares or cuts the values it was given instead. `md.date` takes CLDR's styles `"short"`, `"medium"`, `"long"` and `"full"`. `md.plural` with a map picks CLDR's plural category for `n` (`zero`, `one`, `two`, `few`, `many`, `other`), falling back to `other`, which is required; the three-argument form is a shorthand for `{"one": one, "other": other}`.

**A locale given.** Each formatting function also takes a locale as its last argument, a BCP 47 tag, and then writes by it instead of `md.lang`: `md.currency(n, code, locale)`, `md.number(n, digits, locale)`, `md.date(d, style, locale)` (`d` a `date`), `md.plural(n, one, other, locale)`, `md.plural(n, forms, locale)` and `md.list(list, kind, locale)`, `kind` being `"and"` or `"or"`: `md.number(1234.5, 1, "de-DE")` is `"1.234,5"`. Such a call reads nothing of the render. A locale that isn't a BCP 47 tag, its subtags joined by `-` (`"xx_yy"`, `"de DE"`), is F024: when the expression is checked, for a string literal, and when it is evaluated otherwise.

**Reading by a locale.** The reverse of writing, each giving none for text that isn't one, never an error:

- `md.parseNumber(text, locale)` reads `text`, trimmed, as `locale` writes a number in digits 0 to 9: the locale's minus sign (or `-`) or none; digits, either ungrouped or grouped by its group separator where it puts groups (the last group of its primary size, those before it of its secondary size, the first no larger: `1,234,567` in `en`, `12,34,567` in `en-IN`); and a fraction after its decimal separator, or none. A space is read for a no-break space, and an apostrophe and a right single quotation mark for each other, as keyboards and word processors type them. Anything else is none: a group in the wrong place (`"7,5"` in `en`), an exponent, a currency symbol.
- `md.parseDate(text, locale)` reads `text`, trimmed, as a `date` in ISO (`2026-10-21`), or as `locale` writes the short date style (`"short"`, above) in the Gregorian calendar and digits 0 to 9: its day, month and year in its order, with the text it writes between them, in which a space matches any run of spaces or none. A day and a month have one or two digits, a year four, or two for the years 2000 to 2099: `md.parseDate("10/21/26", "en-US")` is `"2026-10-21"`. Anything else is none: month names, another order, a day its month doesn't have.

**Checking.** Expressions in `compmd` definitions MUST be type-checked when the definition is loaded; expressions in document bodies are checked against the frontmatter when rendered. Any parse, type or evaluation error is F024, reported with the column inside the expression and, for unknown variables, the nearest declared name.

**Bounded evaluation.** A processor MUST bound the work of each evaluation, so no expression can hang a render, and stop an evaluation that goes past its bound with F024, at the expression's first column (where a bound runs out differs between processors). The bound conformance cases assume is 100,000 steps: one for each node of the expression evaluated, one for each character of a string and each element of a list or a map built, and one for each pair of values compared. An extension's function counts the same: a step for each element it sorts, flattens, ranges over or compares, and each character a pattern reads. A processor MAY bound lower, on a small device.

**Pure expressions.** A host can evaluate expressions of its own, outside any document: one that reads a value from the text typed into a table, one that shows it, one that checks it. Such an expression is **pure**: it reads only the variables the host gives it, each with a type of section 7.3 typed as the table above says, or one of the host's object types with an object as its value (*Host objects*, section 8.6, whose rules hold for it as for a document), and nothing of a render. So it has no `md` variable (no document data, no `md.lang`, no `md.tz`), calls none of `md.now()`, `md.today()`, `md.dateOf` and `md.startOf`, which read the render context, and the formatting functions (`md.currency`, `md.number`, `md.date`, `md.plural`, `md.list`) only with a locale given (above), and a timestamp's getter names its time zone: an offset such as `"+02:00"`, or an IANA name such as `"Europe/Istanbul"` (ASCII case ignored), read from the processor's own copy of the tzdb, never the host's or the system's, so its offset follows the zone's daylight saving changes the same way everywhere; a name that copy lacks is F024 when evaluated. A processor states the tzdb release it carries, beside the spec version it implements, and a render reads it as `md.tzdb`. It gives the same result for the same values wherever it runs, a getter naming a zone the same result for the same tzdb release, and a call given a locale the same result for the same values and the same locale data (the CLDR release, which the spec doesn't pin); the host writes the result for its reader, in their language, around it, or names their locale in the expression. A pure expression is checked against its variables' types once, when the host compiles it, and anything else in it is F024 then; it is then evaluated for each value, each evaluation bounded as above.

### 8.3 Control flow

Control flow is two ordinary `@compmd/core` containers, `if` and `each`. They use the same syntax, named closers and diagnostics as every other component; there are no keywords.

#### `if`

| Param  | Type                | Meaning                                      |
| ------ | ------------------- | -------------------------------------------- |
| `when` | `boolean`           | required; the default slot renders when true |

Slot `else` renders when `when` is false.

```md
::: if {when=(kind == "warning")}
**Read before upgrading.**
:: #else
This release is backward compatible.
::: /if
```

Prefer an expression in a param over an `if` when only a value differs: `tone=(done ? "success" : "neutral")` instead of two branches.

#### `each`

| Param  | Type                                          | Meaning                                                             |
| ------ | --------------------------------------------- | ------------------------------------------------------------------- |
| `in`   | `array`                                       | required; the items                                                 |
| `as`   | `name`                                        | required; the item's variable name, a CEL identifier (no `-`)       |
| `join` | `none \| list \| inline = none`               | how iterations combine                                              |
| `sep`  | string = `" "`                                | separator for `join=inline`                                         |
| `last` | string?                                       | separator before the last item for `join=inline`; defaults to `sep` |

| Slot     | Renders                                                    |
| -------- | ---------------------------------------------------------- |
| default  | once per item, with the `as` variable and `md.loop` bound    |
| `before` | once, above the result, only if there is at least one item |
| `empty`  | once, only if there are no items                           |

`md.loop` has `index` (0-based, matching CEL list positions), number (1-based, for display), `count`, `first` and `last`. The `as` variable and `md.loop` are visible in the default slot only; nested `each` blocks see their own `md.loop`, and outer items by their `as` names.

**Join modes.** CompMD parses before it expands, so each iteration's default slot is already Markdown blocks; `join` says how they combine.

| `join`   | Each iteration's default slot must be | Result                                                                                  |
| -------- | ------------------------------------- | --------------------------------------------------------------------------------------- |
| `none`   | anything                              | blocks appended in order                                                                |
| `list`   | list items of one list type           | one list. Ordered lists number continuously. Tight unless any item contains blank lines |
| `inline` | exactly one paragraph                 | one paragraph, iterations separated by `sep`, the last pair by `last`                   |

An iteration whose shape does not match is F025, reported at the opener and naming the first offending line. A default slot that is a single list item with `join` unset is W103.

```md
::: each {in=(md.doc.changes.filter(c, c.type == "breaking")) as=c join=list}
- {{c.text}} ([#{{c.pr}}](https://github.com/acme/rayplay/pull/{{c.pr}}))

:: #before
## Breaking changes
::: /each

::: each {in=(md.doc.stack) as=s join=inline sep=", " last=" and "}
[{{s.name}}]({{s.url}})
::: /each
```

The first block renders a heading and one list, or nothing when there are no breaking changes. The `:: #before` line is at the container's own level, not indented under the list item, which would put it inside the item. The second block renders one paragraph, such as "Rust, wgpu and WebAssembly".

**Repeating a component.** `each` around a component repeats it once per record, in order; the component knows nothing about the iteration:

```md
::: each {in=(md.data.team) as=p}
::: card {title="{{p.name}}"}
{{p.role}}, since {{p.since}}
::: /card
::: /each
```

When a component must decide where each record's template goes (grouping, a calendar), it declares a template slot instead (section 7.5). `each`'s own signature is one: `in: array`, `as: name`, `slots: {default: {each: in, as: as}, before: {}, empty: {}}`; its `join` modes are its own.

**Tables.** A GFM table is one block, so `each` cannot produce table rows. Data tables come from a component (for example a pack's `:: table {rows=(md.doc.plans) cols=(["name", "price"])}`).

### 8.4 Computed text

`{{ }}` takes paths only. Computed or formatted text in prose uses the `@compmd/core` inline component `value`:

| Param | Type       | Meaning                    |
| ----- | ---------- | -------------------------- |
| `of`  | `string`   | required; rendered as text. Numbers and dates go through `string()` or a formatting function: `of=(string(size(rows)))`. An `optional(string)` is taken too, and renders its value, or nothing when it is none |

```md
The annual plan is :value[$120/year]{of=(md.currency(md.doc.price * 10, "USD") + "/year")},
saving :value[$24]{of=(md.currency(md.doc.price * 2, "USD"))}.

# :value[Release notes]{of=(md.doc.strings[md.lang].title)}
```

The fallback is what plain renderers and failing processors show, so authors SHOULD write the value it normally produces.

### 8.5 Evaluation

- **Rendering is a function of its inputs only:** the document, its imports, its data and the render context. The same inputs MUST give the same output.
- **The render context** is the render time (`md.now()`, `md.today()`), the render's time zone, and the values of the document's inputs (section 8.7). The time zone (`md.tz`) is the document's `tz` key (section 2.1) when present, otherwise the processor's.
- **When to render is the processor's choice:** once at build time, on a schedule, when data or an input changes, or each time a reader opens the document. The spec sets no refresh rule. A processor that renders again because something changed MUST produce what a fresh render with the new values would.
- There is no other reader context: no viewer identity, device or locale detection. Behaviour beyond inputs (tabs, toggles, platform detection) belongs in a host-language component.
- Evaluation is side-effect free and always terminates.
- **Output size.** Every processor MUST render documents whose expanded tree (section 12.3) has up to 100,000 nodes, and SHOULD render them within one second. Beyond 100,000 nodes, a processor MAY stop with F034 at the `each`, template slot or invocation whose expansion crossed the limit; processors MAY allow more. Nested `each` blocks are how documents get there: four nested 100-element lists are 100 million nodes.
- **Work.** Expansion that makes no nodes still takes time: nested `each` blocks over lists whose iterations make nothing, or `display=contents` definitions that each invoke the next twice. Every processor MUST do up to 1,000,000 iterations of `each` and template slots and invocations of components in one expansion; beyond, a processor MAY stop with F034 at the `each`, template slot or invocation that crossed the limit, as for nodes; processors MAY allow more. Examples (section 7.8) count toward their document's limits, not limits of their own.
- **Depth.** Every processor MUST render a document whose tree (section 12) nests blocks up to 100 deep (containers, quotes, list items and the blocks in them), and whose expansion nests invocations up to 100 deep. Beyond, a processor MAY stop with F038 at the block or invocation that crossed the limit; processors MAY allow more.
- `compmd` definitions, including expressions and control flow, still need no sandbox (section 15).

### 8.6 Data imports

The `data` key under `md` loads data from files or URLs into `md.data`, for use in expressions and interpolation.

```yaml
---
md:
  version: 1
  data:
    - from: ./team.yaml
      as: team
    - from: ./plans.csv
      as: plans
      schema: {name: string, price: number, seats: number}
    - from: "@myorg/ui/icons.json"
      as: icons
    - from: ./site.comp.md
      as: site
    - from: https://api.example.com/status.json
      as: status
      cache: 1h
      fallback: ./status.json
---

::: each {in=(md.data.team.filter(p, p.active)) as=p join=list}
- **{{p.name}}**, {{p.role}}
::: /each
```

| Key        | Type                                | Rule                                                                                                 |
| ---------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `from`     | string                              | required; a relative path, a file inside an imported pack (`@scope/pack/file`), an `https://` URL, or a `host:` source (below); MAY interpolate inputs (below) |
| `as`       | name                                | required; the name the loaded value gets in the document: `as: team` makes it `md.data.team`        |
| `schema`   | declarations (section 7.3)          | optional; for a list of records, the type of each field, and `from` to rename a key                  |
| `cache`    | duration (`30s`, `10m`, `1h`, `1d`) | optional; remote only; how long a fetched copy may be reused                                         |
| `fallback` | local path                          | optional; remote and `host:` only; loaded when the source fails                                      |
| `delimiter` | one character                      | optional; CSV only; the field separator, default `,` (a tab for `.tsv`)                              |

**Formats** are chosen by extension, or by `Content-Type` for URLs:

- `.yaml`, `.yml` and `.json` load as their natural value: YAML with the core schema (section 2.1), JSON numbers as `double`s.
- `.csv` and `.tsv` load as a list of maps keyed by the header row (below).
- `.comp.md` contributes its author's frontmatter keys only (what is `md.doc` in that document).

**CSV** follows [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180): fields separated by the `delimiter`, `"` quotes a field and `""` writes a quote, quoted fields may hold separators and line breaks, lines end in LF or CRLF, the text is UTF-8 (a byte order mark is ignored). The first row is the header and is required.

- Without `schema`, every value is a string, and an empty cell is `""`.
- With `schema`, cells are read by the declared type: numbers with `.` as the decimal mark, booleans as `true` or `false`, dates as ISO dates (section 8.2). An empty cell is `null` for an optional field (`number?`) and F027 otherwise. Decimal commas (`1,50`) are not numbers; declare such columns as `string`.
- A row with more or fewer cells than the header is F027 for that record. A header with a duplicate or empty name is F026.

**Typing.** With `schema`, expressions over the data are type-checked like param expressions, and each record is validated when loaded (F027). Without it, the data is `dyn` and type errors surface at evaluation (F024); for data without a `schema`, the F024 message SHOULD suggest adding one.

**Renaming.** A `schema` entry's `from` names the key in the data, so keys that aren't identifiers (spreadsheet headers with spaces or `-`) get names paths can use:

```yaml
md:
  data:
    - from: ./sales.csv
      as: sales
      schema:
        product: {from: "Product", type: string}
        unit_price: {from: "Unit price", type: number}
        units_sold: {from: "units-sold", type: number}
```

```md
::: each {in=(md.data.sales) as=s join=list}
- {{s.product}}: {{s.units_sold}} sold at {{s.unit_price}}
::: /each
```

**Scope** is lexical: data imported by a pack is visible to that pack's definitions only, never to documents importing the pack.

**Relative paths** resolve against the file they are written in, as `url()` does in CSS. This applies to data `from` and `fallback` values, imports (section 6.1), a font's files (section 9.4), `file` and `url` params' values (section 7.3), and link and image destinations in `compmd` definition bodies: `![](./icons/star.svg)` in a pack's `card` is the pack's file wherever `card` is used. Slot content is written by the caller, so its paths resolve against the caller's document. So do a body's destinations that start with an interpolation of a param, of a field of one, or of an `each` or template slot name over one, and a `file` or `url` param given such a value (`src=(src)`): the value came from the caller, so `[{{title}}]({{href}})` in a pack's `link-card` called with `href=harbour.comp.md` links the caller's `harbour.comp.md`. A destination that starts with literal text keeps the definition's base, so `![](./icons/{{icon}}.svg)` is the pack's icon. A relative path cannot leave its root, the pack's folder or the document's project folder (which the processor decides): `../` beyond it is F026. Making a pack's files reachable in the output is the processor's job: the expanded tree writes a pack's file by its place, marked as one, and a destination or a font's file elsewhere in the root folder relative to the processed document (section 12.3).

Values in data are never paths: a frontmatter value `logo: ./logo.png`, imported from another folder and used as `![]({{md.data.site.logo}})`, resolves where it is used. Data meant to be used elsewhere SHOULD hold absolute or root-relative URLs.

**Host sources.** A `from` that starts with `host:` names data the processor provides, such as a host application's own records; the processor defines what follows the colon. It is the one extension point for data from hosts:

```yaml
md:
  data:
    - from: host:tasks?status=open&project={{md.input.project}}
      as: tasks
      schema: {title: string, due: date, project: string}
```

- Host data lands in `md.data` like any other import, with the same `schema`, F026, F027 and `fallback` rules. Hosts add no variables: expressions see only what section 8.2 lists.
- A `host:` source SHOULD have a `schema`, since the document can't otherwise know the data's shape, and two hosts may give the same name different shapes.
- A processor that doesn't provide the source reports F026 and uses `fallback`, or `null` (an `each` over it renders its `empty` slot). A processor MAY report W113 for each `host:` source, for portable documents.
- Access is the host's: the document carries no credentials. When the host's data changes, the processor renders again (section 8.5). Changing host data is not a data import; it belongs in a host-language component.

**Host objects.** A host's data is often a graph of linked records: a book whose `author` is another record, a task whose `parent` is a task. A host MAY declare **object types** and give a `host:` source as an **object** of one, or a list of them. An object is known by its type and its **id**, the host's own string for the record; the processor reads its fields from the host as expressions read them. A document declares no object type, and the host adds no variable: such a source has the host's type, and everything linked from it is reachable from there. A `schema` on it is ignored, the host's type winning.

```yaml
md:
  data:
    - from: "host:current-book"
      as: book
```

`{{md.data.book.author.name}}` reads the book's author's name, asking the host for `author`, then for `name`.

- **Declarations.** The host gives its declarations with each processing, a list of types, each with an `id`, a `label` and its `fields`; a field has an `id`, a `label`, a `type`, and optionally a `doc` and a `default`. An identifier is a CEL identifier, what expressions write; a label is what people read, and messages show it beside the identifier when they differ: `` `Due date` (`due_date`) ``. A field's type is any value type of the profile (section 8.2), by its CEL name or its CompMD one: `string`, `number` (`double`), `boolean` (`bool`), `int`, `uint`, `timestamp`, `duration`; or `date` or a grammar type (section 9.4), strings of their grammar; `list<T>` or `map<T>` (string keys); or an object type's identifier, its own type's included. A `?` makes it optional. So an app's value that CEL has a type for needs no change here; one it has none for, an amount with its currency, is an object type of the app's. A type's identifier is unique among the host's types and is no CEL type's name. A declaration that names no declared type, has an identifier that isn't one, repeats a name, gives a `default` of another type, declares a list of optionals (`list<number?>`), or gives a field with no zero value (a `timestamp`, a `date` or a grammar type) that is neither optional nor given a `default`, is the host's error, not the document's: the processing refuses it. With its declarations, the host names the type of each `host:` source it gives as objects, by the source's name (its address after `host:`, up to any `?`): an object type's identifier, or `list<T>` of one, `{"current-book": "Book", "books": "list<Book>"}`. A name it gives that isn't such a type is refused as its declarations are.

  ```json
  [
    { "id": "Book", "label": "Book", "fields": [
      { "id": "title", "label": "Title", "type": "string" },
      { "id": "author", "label": "Author", "type": "Author" },
      { "id": "rating", "label": "Rating", "type": "number?" } ] },
    { "id": "Author", "label": "Author", "fields": [
      { "id": "name", "label": "Name", "type": "string" },
      { "id": "books", "label": "Books", "type": "list<Book>" } ] }
  ]
  ```
- **Values.** A field's value crosses from the host as JSON, as CEL's JSON mapping writes it: a number for a `number`, an `int` or a `uint` (a whole one for the last two, not below zero for a `uint`), text for a `timestamp` (RFC 3339, `"2026-10-21T10:00:00Z"`, as `timestamp()` takes it) and for a `duration` (`"5400s"`, as `duration()` takes it), and a `default` is written the same way. An object crosses from the host as JSON, `{"$object": "Author", "id": "author-3"}`, as a source's value, a field's, or an element of a list. `$object` is reserved: a plain record with a `$object` key can't come from a `host:` source (F026). A source with no record (no book is current) is the **empty object** of its type, `{"$object": "Book"}` with no id. A source the host can't give at all is a failed source: its `fallback`, or F026; so is a source whose value isn't of the type the host named for it.
- **Checking.** An object is typed by its type (section 8.2). A source the host names a type for has that type when the document is checked, so `md.data.book.autor` and `md.data.book == "book-17"` are found then; a source it names none for is `dyn` until it is read, and what reading it finds is the same F024, where the expression is evaluated. So a document checked by a host that names no type for its source, another host than the one it was written for, finds a field the type lacks only when it is evaluated, and its comparisons of an object with anything but an object of its type are `false`, with no diagnostic (*Identity*). `x.f`, `has(x.f)` and `x.?f` on a field the type lacks are F024, where `f` is written, naming the type and the nearest field: `` `Book` has no field `autor`; did you mean `author`? ``. `==` and `!=` take two values of one object type, and nothing else. An object isn't a map: `in`, `size()` and the macros don't take one, while a field that is a `list<Book>` is a list they take. `each` binds its `as` name to each object of a list as a macro does. An object is never shown or passed whole: `{{md.data.book}}`, an object in `:value`, or an object anywhere in a component's param value is F024, `` `Book` can't be shown; show one of its fields ``. A document gives a component records as JSON, built with `map` and optional entries: `md.data.books.map(b, {"title": b.title, ?"rating": b.rating})`.
- **Unset fields.** No read is an error for being unset. A field of an object type reads as that type's empty object, so `book.author.country.name` reads through unset links. An optional field reads as `optional(T)`, none when unset, and `.?` on one doesn't nest. Any other field reads as its `default`, or else as its type's zero value: `""`, `0.0`, `false`, `0`, `duration("0s")`, `[]`, `{}`.
- **`has()` and `.?`.** `has(x.f)` is whether the record has a value for `f`; on the empty object every field is unset. `x.?f` is the field when set, and none otherwise.
- **Identity.** Two objects are equal when they have one type and one id, however deep each was read; comparing them asks the host nothing and ends on any cycle. The empty object equals nothing, itself included, so two tasks with no parent have `a.parent == b.parent` false. Through `dyn`, where the checker can't tell, an object compared with anything but an object of its type is unequal, as CEL's heterogeneous equality has it: an object of another type, a string, a map, a number. `in` on a list of objects uses the same rule.
- **Reads.** A field is read from the host the first time an expression reads it, and kept for the rest of that processing, so one processing sees one value of each field (section 8.5); the next processing reads again. A read the host fails is an error, never "unset": the expression is F024, where the field is written, with the host's message, `` the host couldn't read `Book.author` of `book-17`: … ``, and a second read of that field in the processing fails the same way. A field read costs one step of an evaluation's bound (section 8.2), and the first, which asks the host, also the size of what it gives. A value that doesn't fit its field's type reads as the field's `default` or zero value, or as none when it is optional, with one W128 for each type and field, counting the values that didn't fit: `` 12 values of `Book.rating` aren't numbers ``.
- A field's type names one object type: a link that may point at a record of any of several types is given as one field for each.

**Values in `from`.** A `from` string MAY interpolate inputs and frontmatter, so the reader's choices pick what is loaded:

```yaml
md:
  data:
    - from: https://api.example.com/sales?from={{md.input.from}}&region={{md.input.region}}
      as: sales
    - from: ./sales-{{md.input.year}}.csv
      as: year
```

- Only `md.input` and `md.doc` paths may appear, never `md.data`, so data from one source can't be sent to another. Anything else is F031.
- An input that a host-language component can change (one bound to an `input<…>` param, section 7.4) may not appear either (F031): component code could otherwise write data into it and send it out (section 15). Inputs changed only through `@compmd/core`'s input components are the reader's own choices.
- Interpolation only (`{{ }}`), no expressions. A value is written as text by its type's rule.
- Each value is percent-encoded as one path segment or one query value: it cannot add `/`, `..`, `?`, `&` or `#`, so a local path stays in its folder and a URL gains no parameters.
- In a URL, the scheme and host are literal (F031 otherwise), so a processor checks the origin (F028) before rendering.
- `fallback` is always a literal path.
- When an input in a `from` changes, the processor loads again and renders again (section 8.5). Cached copies are keyed by the final URL or path.

**Remote data.**

- Only `https://` URLs are allowed. The scheme and host MUST be literal; values from inputs go only into the path and query (see "Values in `from`" above).
- The origin learns the values the reader picked, since they are part of the request.
- A processor fetches only from origins allowed by its user or host configuration; the document cannot grant access. A host MAY allow every origin, for documents it publishes itself (section 15). A disallowed origin is F028.
- A processor that fetches while a reader views the document MUST ask the reader the first time a document needs an origin the reader hasn't decided on, and remember the answer; the same answer covers the document's images from that origin (section 15). Origins the host configured need no question, and none does when the host allows every origin. Until the reader allows the origin, it is disallowed (F028), and the document renders with the `fallback`.
- Documents carry no credentials. Authenticated sources are configured per origin by the host, or reached through a host-language component.
- A failed fetch uses `fallback` if present; otherwise it is F026 and the data is `null` (an `each` over it renders its `empty` slot), in either mode: strict mode fails processing on it, as on any `F` error (section 10.1).
- A source the host is still getting is pending (section 6.4): it loads as a failed fetch does, its `fallback` or `null`, but without F026. The document renders again when it arrives, and when the host gives up on it, it is a failed fetch.

**Errors.** A missing, unreachable or unparseable source is F026, reported at the line and column inside the data file when available. A record that violates `schema` is F027, naming the record and field.

### 8.7 Inputs

An input is a typed value the reader can change, such as the start date of a dashboard. Inputs are declared in the `inputs` key under `md`, read as `md.input.<name>`, and changed through input components.

```md
---
md:
  version: 1
  import:
    - from: "@myorg/charts@1"
      names: [chart]
  inputs:
    from: date = (md.today())
    region: all | eu | us = all
  data:
    - from: ./sales.csv
      as: sales
      schema: {date: date, region: string, amount: number}
---

:: date-input[From: today] {bind=from}
:: select-input[Region: all] {bind=region}

:: chart[Sales by day] {rows=(md.data.sales.filter(s, s.date >= md.input.from && (md.input.region == "all" || s.region == md.input.region)))}
```

**Declaring.** Each entry under `inputs` names an input, a CEL identifier, and gives its type and default as a declaration (section 7.3). Every input MUST have a default, so a document always renders. Inputs belong to the document being rendered: `md.input` is available in document bodies and in `from` values (section 8.6), not in `compmd` definition bodies, which receive input values as params. An imported document's inputs are not used. An example's are its own, starting at their defaults (section 7.8).

**Values.** An input's value comes from whoever runs the processor (a command-line argument, a URL query, a host) when given, otherwise from its default. A given value that doesn't match the input's type is rejected, and the default is used. Where values are kept between renders is the processor's business.

**Input components.** `@compmd/core` provides leaves, implemented by the processor (section 9), that show an input's value and let the reader change it:

| Component         | Edits inputs of type                 |
| -------------- | ------------------------------------ |
| `date-input`   | `date`                               |
| `number-input` | `number`                             |
| `text-input`   | `string`                             |
| `select-input` | an enum; its members are the choices (`input<enum>`) |
| `toggle-input` | `boolean`                            |

- Each takes `bind`, a param of type `input<…>` naming a declared input (section 7.4). An undeclared name, or an input of a type the component cannot edit, is F030.
- The fallback is the input's label as plain renderers show it; authors SHOULD write the default value into it ("From: today").
- A processor that is not interactive renders an input component as a static display of the value, or as its fallback.
- When the reader changes a value, the processor renders again (section 8.5).

**One direction.** Values flow from inputs to expressions to output. There are no events, scripts or other state; `compmd` definitions stay free of code and need no sandbox (section 15). Host-language components change an input only through a param of type `input<…>` that the document binds to it (section 7.4).

## 9. Built-ins: the @compmd/core pack

Built-ins are an ordinary pack, `@compmd/core`, imported into every document. It declares one primitive the processor implements, `box`, and builds `stack`, `row` and `grid` on it in the CompMD language.

| Component  | Defined as    | Lays out children                                                   | Own params                                                                                                                                  |
| ------- | ------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `box`   | processor     | per `display`                                                       | `display` (`block`, `flex`, `grid`; `contents` on a definition fence, section 9.2), `flex-direction`, `gap`, `align-items`, `justify-content`, `flex-wrap`, `grid-template-columns`, `grid-template-rows`, `grid-auto-rows`, `grid-template-areas` |
| `stack` | CompMD, on `box` | top to bottom                                                       | `gap`, `align-items`                                                                                                                        |
| `row`   | CompMD, on `box` | side by side, wrapping when there isn't room                        | `gap`, `align-items`, `justify-content`, `flex-wrap` (`wrap` by default, or `nowrap`)                                                       |
| `grid`  | CompMD, on `box` | as cards, as many per row as fit (`min`), or on an exact grid       | `min`, `gap`, `align-items`, `grid-template-columns`, `grid-template-rows`, `grid-auto-rows`, `grid-template-areas`                         |

- **Names.** A param that sets one CSS property is named after that property and takes its values (section 9.4), so people and tools can guess it. CompMD's own names are only for what no single CSS property does: `min`, `scroll`, `fill`, `sticky`, `show` and `hide`. `justify-content` also accepts `between` and `around` for `space-between` and `space-around`.
- **`grid`** with `min` sets `grid-template-columns` to `repeat(auto-fill, minmax(<min>, 1fr))`: `::: grid {min=14rem gap=m}` shows three cards across a wide page and one per row on a phone. With neither `min` nor a template, a grid has one column, so `::: grid {md:grid-template-columns="3fr 2fr"}` puts two blocks side by side from `md` up and stacks them below it.
- **Rows of one height.** A grid's cards are as tall as the tallest in their row, but rows differ. `grid-auto-rows` sizes the rows no template gives, as CSS's property does: `::: grid {min=14rem grid-auto-rows=1fr}` makes every row as tall as the tallest, however many rows `min` makes at each width.
- **Exact grids** place their children with `grid-area` (section 9.2): `::: grid {grid-template-columns="12rem 1fr" grid-template-areas="'head head' 'side main'"}`.

`@compmd/core` also exports `if` and `each` (section 8.3), `value` (section 8.4) and the input components (section 8.7), which the processor implements too.

**Components the processor implements.** In a pack a processor provides (`@compmd/core`, an ambient pack, section 6.3), a signature fence with no definition and no import means the processor implements that component: the pack states its signature, so documents get validation and fallbacks for it like for any component. In a document, a signature fence with nothing to attach to is F002. A processor targets a new output (PDF, terminal) by implementing `box` alone.

````md
---
md:
  version: 1
  export:
    pack: "@compmd/core"
    version: "1.0.0"
    names: "*"
---

```compmd component=box signature
params:
  display: block | flex | grid | contents = block
  flex-direction: row | column = row
  gap: space = none
  align-items: start | center | end | stretch = stretch
  justify-content: start | center | end | between | around | space-between | space-around = start
  flex-wrap: wrap | nowrap = nowrap
  grid-template-columns: tracks?
  grid-template-rows: tracks?
  grid-auto-rows: tracks?
  grid-template-areas: areas?
slots: [default]
```

```compmd component=row {display=flex flex-direction=row gap=(gap) align-items=(align_items) justify-content=(justify_content) flex-wrap=(flex_wrap)}
params:
  gap: space = none
  align-items: start | center | end | stretch = stretch
  justify-content: start | center | end | between | around | space-between | space-around = start
  flex-wrap: wrap | nowrap = wrap
slots: [default]
---
{{md.slot}}
```
````

`stack` and `grid` follow the same pattern: the fence styles the component's box, and the body is the slot. The pack also documents each built-in (*Documentation*, section 7.3), which is left out here. Because `@compmd/core` is written in CompMD, third-party packs can define their own layouts the same way.

**Positioned layout.** Any block can be placed at a position in its box with the `inset-*` common params (section 9.2), like a note pinned on a board:

```md
::: box {height=12rem padding=m}
This week's notes, pinned where they matter.

::: box {inset-inline-start=60% inset-block-start=3rem width=30%}
Skipped Tuesday: travel.
::: /box

:: badge[3 new] {inset-inline-end=8px inset-block-start=8px}
::: /box
```

The paragraph flows as usual; the note and the badge are placed over it.

### 9.1 Items

Each top-level block in a layout container's default slot is one **item**: a paragraph, list, table, heading, leaf, or nested container. To make several blocks one item, wrap them in `::: box`. A `compmd` component is one item, its box, unless its definition is `display=contents`; then its blocks are the container's items (section 9.2).

### 9.2 Common params

Any container or leaf (built-in or not) accepts these params, applied to its outer box:

| Param                                         | Values                                                  | Example                  |
| --------------------------------------------- | ------------------------------------------------------- | ------------------------ |
| `width`, `height`, `min-width`, `max-width`   | a length, a percentage or `auto`                        | `width=40%`              |
| `padding`                                     | one or two spaces (`none`, `s`, `m`, `l` or a length): block, then inline | `padding=m`, `padding="s l"` |
| `padding-inline`, `padding-block`             | one or two spaces (`none`, `s`, `m`, `l` or a length): start, then end | `padding-inline=l`       |
| `padding-inline-start`, `padding-inline-end`, `padding-block-start`, `padding-block-end` | a space (`none`, `s`, `m`, `l` or a length) | `padding-block-start=s`  |
| `border`                                      | a token (`none`, `subtle`, `strong`) or a CSS border     | `border=subtle`, `border="1px solid"` |
| `border-inline-start`, `border-inline-end`, `border-block-start`, `border-block-end` | as `border`, for that side: a token (`none`, `subtle`, `strong`) or a CSS border | `border-inline-start=strong` |
| `border-radius`                               | a token (`none`, `s`, `m`, `l`, `full`) or a length      | `border-radius=m`        |
| `shadow`                                      | a token (`none`, `s`, `m`, `l`)                          | `shadow=m`               |
| `rotate`                                      | an angle in `deg`, from `-15deg` to `15deg`              | `rotate=-2deg`           |
| `background`                                  | a token (`none`, `subtle`, `strong`, `accent`), a CSS color, or a linear or radial gradient (section 9.4) | `background=subtle`  |
| `font-size`                                   | a token (`s`, `m`, `l`, `xl`) or a length                | `font-size=s`            |
| `font-weight`                                 | `normal` or `bold`                                       | `font-weight=bold`       |
| `font-style`                                  | `normal` or `italic`                                     | `font-style=italic`      |
| `font-family`                                 | a token (`body`, `heading`, `mono`) or a declared font   | `font-family=heading`    |
| `color`                                       | a token (`muted`, `accent`) or a CSS color               | `color=muted`            |
| `text-align`                                  | `start`, `center` or `end`                               | `text-align=center`      |
| `line-height`                                 | a token (`tight`, `normal`, `loose`) or a number         | `line-height=tight`      |
| `letter-spacing`                              | a token (`tight`, `normal`, `wide`) or a length          | `letter-spacing=wide`    |
| `text-transform`                              | `none`, `uppercase`, `lowercase` or `capitalize`         | `text-transform=uppercase` |
| `text-decoration`                             | `none`, `underline` or `line-through`                    | `text-decoration=underline` |
| `grid-area`                                   | an area name of the parent's `grid-template-areas`      | `grid-area=side`         |
| `order`                                       | `first`, `last`, `none`                                 | `order=first`            |
| `align-self`                                  | `start`, `center`, `end`, `stretch`                     | `align-self=center`      |
| `justify-self`                                | `start`, `center`, `end`                                | `justify-self=end`       |
| `aspect-ratio`                                | width over height, or `none`                            | `aspect-ratio=16/9`      |
| `object-fit`                                  | `contain`, `cover`, `fill`; no breakpoint               | `object-fit=cover`       |
| `object-position`                             | one or two of `start`, `center`, `end`: block, then inline; no breakpoint | `object-position="center start"` |
| `inset-inline-start`, `inset-inline-end`, `inset-block-start`, `inset-block-end` | a length, a percentage or `auto` (the default) | `inset-inline-start=16px` |
| `scroll`                                      | a flag, or `true` or `false`                            | `scroll`                 |
| `fill`                                        | a flag, or `true` or `false`                            | `fill`                   |
| `sticky`                                      | `top`, `bottom`, `none`                                 | `sticky=top`             |
| `stretch-link`                                | a flag, or `true` or `false`; no breakpoint             | `stretch-link`           |
| `controls`                                    | a flag, `true` or `false`, or a list of `zoom` and `expand`; no breakpoint | `controls="expand"` |
| `zoom`                                        | `fit` or `natural`; no breakpoint                       | `zoom=natural`           |
| `show`, `hide`                                | `sm`, `md`, `lg`                                        | `show=md`                |

- **The outer box.** Every component invocation that is a block has one box, as a custom element does. A host-language component's box is its `target` (section 7.4). A `compmd` component's box holds its body, whatever its params, body or data: `::: row {height=8rem .toolbar}` is one box with the row's layout, the height and the class, so a block placed by position in it uses that height and `.toolbar > *` selects the row's items.
  - **The definition styles its box** with its fence's params (section 7), and **the caller's params override them** as a later cascade layer does in CSS: per property, a shorthand counting as its longhands (`padding` covers `padding-block`, `padding-inline` and the four sides; `border` covers its four sides), and from the caller's breakpoint up (breakpoints decide where a value applies, not which wins). Classes add up. A `card` fenced `{padding=s md:padding=m}` called with `{padding=l}` has `l` at every width; called with `{md:padding=xl}` it has `s` below `md` and `xl` from `md` up. A `fill`, `grid-area` or `sticky` the box needs wherever it's used goes on the fence: a definition whose body is a filling list view is fenced `{fill}`, or its box is as tall as the list's content.
  - **`display=contents`** on a `compmd` fence means the component has no box: its blocks are its parent's items (section 9.1), and blocks it places by position are placed in its parent's box. It is written as a bare value with no breakpoint, and only on a definition fence (F009 elsewhere). The fence then takes no other param, and an invocation gives such a component no common params, `class` or `id`, since there is no box for them (W120 for each).
  - Insets follow CSS: a caller's `inset-inline-start` doesn't remove the fence's `inset-inline-end`, so the block stretches between them; `inset-inline-end=auto` moves it instead.
- **Sizes include padding and border.** `width`, `max-width` and `aspect-ratio` measure the block with its padding and border.
- **`object-fit` and `object-position`** say how what a host-language component draws sits in its box (section 7.4), and how an image box's image does, with CSS's meanings: `contain` (the default) as large as fits, `cover` filling the box and cropped, `fill` stretched; and where it sits, `center` by default. `object-position`'s one value is both positions, two are the block position then the inline one, as `padding`'s two values are. They are written without a breakpoint (F008 with one), since a component receives them as values, which a breakpoint isn't. `fill` here is CSS's `object-fit: fill`, stretching, and differs from the flag `fill`.
  - **An image box** is a `box` (a `compmd` component's box among them) whose content in the expanded tree is one paragraph holding one image, alone or as a link's only content, white space aside. Its image takes the box's inside, the box less its border and padding, so the box's height crops it: from `height`, `aspect-ratio` or `fill`, or a layout that stretches it, as a grid row does. Without one, the box is as tall as the image at the box's width, and nothing is cropped. `::: box {aspect-ratio=4/3 object-fit=cover}` around `![Boats at the quay](harbour.jpg)` crops the photo to 4:3 whatever its own shape, on screen and on paper. Since it is found in the expanded tree, a definition makes one around an image it is given: `::: box {aspect-ratio=(ratio) object-fit=cover}` around `{{md.slot.image}}`.
  - On a block that is neither a host-language component nor an image box, they mean nothing: W125 (a box with an image and a caption, whose image needs a box of its own).
- **Output order is source order.** No layout param (`order`, `grid-area`, `grid-template-areas`, `inset-*`, breakpoints) changes the order of the output: screen readers, tab order, copy and paste, and plain renderers follow the source, so content is written in reading order. `order`, `grid-area` and `inset-*` move blocks on screen only. Authors SHOULD keep the visual order close to the source order where blocks hold links or inputs, so keyboard focus doesn't jump around the screen.
- **`justify-self`** is CSS's in a grid. In a parent that lays out with flexbox (`stack`, `row`), `end` pushes the block, and the blocks after it, to the end.
- **`scroll`** makes the block's content scroll inside it, so wide content (a table on a phone) doesn't scroll the page.
- **`fill`** makes a block take the height its parent leaves; at the top level, the height of the area the processor renders into. Nested `fill` and `scroll` blocks scroll instead of growing past their parent. In a document that flows, with no fixed height, `fill` does nothing.
- **`sticky`** keeps the block at that edge of the nearest area that scrolls it.
- **`shadow`** gives the box a shadow, from the visual tokens (section 9.4), so it stands out of the page: a note pinned on it. **`rotate`** turns the box by its angle, about its centre, as CSS's `rotate` does: the blocks around it are laid out as if it weren't turned, and it is drawn turned over them. Both print.
- **Type** (`font-size`, `font-weight`, `font-style`, `font-family`, `color`, `text-align`, `line-height`, `letter-spacing`, `text-transform`, `text-decoration`) sets the type of the box's text, as CSS's properties of those names do, and is inherited as theirs are: it reaches everything the box holds, nested boxes included, until one sets its own. The size tokens are in `em`, so `font-size=s` on a badge in a heading is small for the heading, and a box's headings keep their sizes relative to its text. `font-family` takes the type tokens (section 9.4), the host's fonts for body text, headings and code, or a font the document declares or imports, which comes with it (section 9.4); never the name of a font on the reader's device, which it has or hasn't. `text-transform` changes how the text shows, not the text: `:badge[new]{text-transform=uppercase}` shows NEW and is read "new". A link keeps its own decoration. A host-language component's box has them too, so what it draws in the page inherits them. They print as shown; a plain renderer shows the text in its own type.
- **Contrast.** A box whose `color` and `background` are both CSS colors written in hex, `rgb()` or `hsl()`, opaque, with a contrast ratio below 4.5:1 (WCAG 2's, for text), is W126. Tokens, other colors and colors from a theme are not checked, since the processor doesn't know the page's colors.
- **`stretch-link`** makes the box's first link cover the whole box: a click anywhere on the box follows it, as a card that is a link is used, while the box's other links stay above it and work as links. Markdown's links are inline, so no link can hold a box's heading and text; the link keeps its own text, which is its accessible name, and a plain renderer shows the link as it is. The box needs a link: without one, the flag is W124. It is written without a breakpoint.
- **`controls`** puts buttons on the box that change how a reader sees what it holds: `zoom`, to scale it and scroll across it, and `expand`, to show it over the whole window and back. The flag, or `true`, is both; `false` is none; a list names the ones the box has: `controls=expand`, `controls="zoom expand"`. Its value is written as it is, never as an expression, and takes no breakpoint, since what a reader can do with a box is decided as the document is written: `controls=(…)` is F009, and so is a name that isn't a control. On an inline box, which has no corner to put them in, it is W130 and ignored. They are a renderer's, for a reader with a script: they never print (section 14), and a renderer without scripts shows the box as it would without them. A rendered code block (section 7.7) and an image box (below) have both unless they say `controls=false`; any other box has none unless it, or its definition fence (section 7), asks for them. A plain Markdown image has no box, so no controls: only a `box` around it does.
- **`zoom`** is where the view of a box with the `zoom` control starts: `fit` (the default), all of what it holds scaled down to the box's width, never enlarged; `natural`, the box as it shows without controls, a drawing wider than the box scrolling in it. It is written as `controls` is, never as an expression and without a breakpoint. On a box without the `zoom` control it means nothing: W131.
- **A block with a position** (an `inset-*` param that isn't `auto`) is taken out of the flow and placed in its **nearest box** in the expanded tree (section 12.3): a `box` (a `compmd` component's box among them), a host-language component's outer box, or one item of a host-language component's slot. `each`, `if`, slots of `compmd` components and `display=contents` components don't count, and neither do list items, quotes and table cells. At the top level, it is placed in the area the processor renders into.
  - It is placed against that box's padding edge: `inset-inline-start` from the start edge (the left in left-to-right languages, the right in right-to-left ones), `inset-inline-end` from the end edge, `inset-block-start` from the top and `inset-block-end` from the bottom. Percentages are of the box's width or height.
  - `width` and `height` size it. Without a `width` it fits its content; with both inline insets it stretches between them.
  - The other blocks flow as if it weren't there. It is drawn over them; among positioned blocks, later ones are on top. Reading order stays source order.
  - `order`, `sticky`, `fill`, `grid-area`, `align-self` and `justify-self` don't apply to it.
  - A box that places blocks needs a height: from its blocks in the flow, as an article with a note pinned on it has, or from `height`, `aspect-ratio` or `fill`. Placed blocks give it none, so a box whose blocks are all placed needs one of those params (W119 otherwise).
- **`show=md`** shows a block from `md` up, **`hide=lg`** hides it from `lg` up, and both together give a range (section 9.3). A hidden block is still rendered, so its state survives a resize, but it is hidden from assistive technology too, not only from view.

### 9.3 Breakpoints

A layout or common param MAY carry a breakpoint prefix: `md:gap=l` overrides `gap` from the `md` breakpoint up. The breakpoints are fixed: `sm` is 480 px, `md` 768 px and `lg` 1024 px. Documents start from the narrowest layout and override upwards.

- **Breakpoints follow a block's nearest box, not the window.** Every param of a block follows the width of its nearest box (section 9.2): its layout (`md:gap`, `md:grid-template-columns`) as well as its size, padding, `show`, `hide`, `order`, `sticky` and self-alignment. At the top level, that is the area the processor renders into. A document shown in a narrow column lays out as on a phone. A processor whose output has no width that changes (a PDF page) uses the width it has. In HTML this is a CSS container query on the nearest box, since CSS lets an element's styles follow an ancestor's width, not its own.
- **A component follows the box it is in, not its own width.** A `card` fenced `{padding=s md:padding=m}`, in `::: grid {min=14rem}` on a page 1000 px wide, has `m` in every card: the grid is 1000 px wide, though each card is about 320 px.
- `grid-area`, `scroll`, `fill`, `stretch-link`, `controls`, `zoom`, `show` and `hide` take no breakpoint. Positions do: `md:inset-inline-start=60%` places a block from `md` up and leaves it in the flow below, and `md:inset-inline-start=auto` does the reverse. W119 is checked at each breakpoint. A breakpoint on a param that takes none (`md:show=md`, or a param of a host-language component), or a breakpoint other than `sm`, `md` and `lg`, is F008, and the param is ignored.
- **A box that blocks follow has no width from its content.** A box whose blocks use breakpoints (a breakpoint prefix on any of their params, or `show` or `hide`) is the box they follow, so where its width would come from its content, it shrinks to nothing. Such a box needs a `width` when it is:
  - in a `row` (any box with `display=flex` and `flex-direction=row`);
  - in a `stack` (any box with `display=flex` and `flex-direction=column`) and not stretched across it: its `align-self`, or else the stack's `align-items`, isn't `stretch`, or its `justify-self` is `center` or `end`;
  - in a `grid` (any box with `display=grid`), with a `justify-self`;
  - positioned (section 9.2), without both `inset-inline-start` and `inset-inline-end`.

  Without a `width` it is W114, checked at each breakpoint. In a box with `display=block`, self-alignment doesn't change a block's width. A block whose own params use breakpoints follows its nearest box and needs nothing.
- A breakpoint value given to a param of a component defined in CompMD applies wherever the definition passes that param on: `md:gap=l` on a `row` reaches its `box`. When an expression in the definition's body uses such a param, the processor evaluates it once per breakpoint, mobile-first (at `md`, the `md` value, or else the `sm` one, or else the base), and each result that differs from the base value becomes a param with that breakpoint: `::: grid {min=14rem md:min=20rem}` gives `grid-template-columns` and `md:grid-template-columns`.

### 9.4 Values and spacing

- **Visual tokens** (`background`, `border` and its sides, `border-radius` and `shadow`, types `surface`, `border`, `radius` and `shadow`) work like spaces: a token or a CSS value, but `shadow`, which takes only its tokens. The tokens are CSS custom properties with defaults built from the text color, so they suit light and dark text with no stylesheet, and a theme may change them:

  | Token | Custom property | Default |
  | --- | --- | --- |
  | `background=subtle`, `strong` | `--compmd-surface-subtle`, `--compmd-surface-strong` | `color-mix(in srgb, currentColor 6%, transparent)`, 12% |
  | `background=accent` | `--compmd-surface-accent` | `color-mix(in srgb, var(--compmd-accent, #0969da) 12%, transparent)` |
  | `border=subtle`, `strong` | `--compmd-border-subtle`, `--compmd-border-strong` | `1px solid color-mix(in srgb, currentColor 20%, transparent)`, 45% |
  | `border-radius=s`, `m`, `l`, `full` | `--compmd-radius-s`, `-m`, `-l`, `-full` | `4px`, `8px`, `16px`, `9999px` |
  | `shadow=s`, `m`, `l` | `--compmd-shadow-s`, `-m`, `-l` | `0 1px 2px color-mix(in srgb, currentColor 20%, transparent)`; `0 2px 6px`, 25%; `0 6px 16px`, 30% |

  `none` means no background, border, rounding or shadow. No token is a CSS keyword of the same param, so a value is never ambiguous.
- **Gradients.** `background` also takes a gradient: `linear-gradient()`, `radial-gradient()`, `repeating-linear-gradient()` or `repeating-radial-gradient()`, to fade a box, stripe it, or cut its corner. A gradient is checked part by part, as a color is, and is then written as is, so it loads nothing and reaches no other CSS: its parts are the words below, numbers with a unit, and CSS colors. Anything else in it is F009: another function (`url()`, `var()`, `calc()`, `image()`), a quote, a backslash, `;`, `{` or `}`, a conic gradient, or fewer than two stops.

  ```text
  linear-gradient( [ <angle> | to <sides> , ]? <stops> )
  radial-gradient( [ [ <shape> || <size> ]? [ at <position> ]? , ]? <stops> )
  repeating-linear-gradient( … ), repeating-radial-gradient( … )   as the two above

  <angle>     a number with deg, rad, grad or turn
  <sides>     block-start or block-end, and/or inline-start or inline-end;
              or top or bottom, and/or left or right
  <shape>     circle | ellipse
  <size>      closest-side | closest-corner | farthest-side | farthest-corner
              | a length (a circle) | two lengths or percentages (an ellipse)
  <position>  one or two of: center, a side as in <sides>, a length or a percentage
  <stops>     two or more <stop>, separated by commas
  <stop>      a CSS color, then up to two lengths or percentages
  ```

  - **Directions follow the text's,** as the rest of the layout does. `block-start` is the top, and `inline-start` the start of a line: the left in left-to-right text, the right in right-to-left text. An angle is logical too: `0deg` points to `block-start` and `90deg` to `inline-end`, so in right-to-left text an angle is mirrored, `90deg` pointing left. CSS's physical sides (`top`, `left`, …) keep their meaning in either direction. One `to` or `at` never mixes logical and physical sides (F009).
  - `linear-gradient(315deg, transparent 1rem, #fff176 1rem)` leaves the box's `block-end` `inline-end` corner out at 45°, whatever the box's shape, at the bottom right in left-to-right text and the bottom left in right-to-left text.
  - W126 doesn't check a gradient, as it doesn't check a token: which of its colors the text sits on is the page's. A gradient prints as a color does.
- **Type tokens** (`font-size`, `font-family`, `color`, `line-height`, `letter-spacing`) work the same way: a token or, but for `font-family`, a CSS value of the param's form (a length, a color, a number). They are CSS custom properties with defaults, so a theme may change them, the host's fonts first:

  | Token | Custom property | Default |
  | --- | --- | --- |
  | `font-size=s`, `m`, `l`, `xl` | `--compmd-text-s`, `-m`, `-l`, `-xl` | `0.875em`, `1em`, `1.25em`, `1.5em` |
  | `font-family=body`, `heading`, `mono` | `--compmd-font-body`, `-heading`, `-mono` | `inherit`, `inherit`, `ui-monospace, monospace` |
  | `color=muted`, `accent` | `--compmd-text-muted`, `--compmd-text-accent` | `color-mix(in srgb, currentColor 65%, transparent)`, `var(--compmd-accent, #0969da)` |
  | `line-height=tight`, `loose` | `--compmd-leading-tight`, `-loose` | `1.2`, `1.8` |
  | `letter-spacing=tight`, `wide` | `--compmd-tracking-tight`, `-wide` | `-0.01em`, `0.05em` |

  `normal` (`line-height`, `letter-spacing`, `font-weight`, `font-style`) and the other params' words (`bold`, `italic`, `start`, `uppercase`, `underline`, …) are CSS's keywords of the same name and mean what they mean there.
- **Fonts of a document's own** come with it: declared once under `md.fonts`, each by a name, its files and a fallback, from the document's own folder or a pack's, never from a URL. `font-family` then takes the name besides the tokens:

  ```yaml
  md:
    fonts:
      harbour-serif:
        fallback: heading
        files:
          - { from: ./fonts/harbour-serif.woff2 }
          - { from: ./fonts/harbour-serif-bold.woff2, weight: bold }
          - { from: ./fonts/harbour-serif-italic.woff2, style: italic }
  ```

  - **The name** is a name like a component's, and the document's: a token's name (`body`, `heading`, `mono`), or a name a font has already, declared or imported, is F013.
  - **`files`** is a list, at least one entry, each a `from`, a relative path (section 8.6) to a `.woff2` or `.woff` file, with its `weight` (`normal` or `bold`, by default `normal`) and `style` (`normal` or `italic`, by default `normal`). Another `from`, another weight or style, or no files is F009; two files of the same weight and style are F013. A path leaving its root is F026.
  - **`fallback`** is `body`, `heading` or `mono`, by default `body`: what shows while the font loads, where the host doesn't load fonts, and in a plain renderer, so the text is the right kind of text whatever happens. Anything else is F009.
  - **A pack's fonts** are exported and imported as its components are, by `fonts` beside `names` (sections 6.1, 6.2), so a newsletter's look, its fonts and the components set in them, is one pack. A definition in the pack uses the pack's own fonts by name.
  - **A name is the document's where it is written** (section 6.3): a bare value names a token or a font of that document, and so does the value of an expression, evaluated at render. So a pack's definition writing `font-family=(family)` can't be given its caller's own font. A name no font has there is F009, at render for an expression, and the param is treated as absent; a font from an import that can't be loaded, or a pending one, is treated as absent without it.
  - **The files are served as images are** (section 8.6): a pack's from its place, among the pack's checked files and within its size cap (section 6.4), the document's from its folder. A file the host can't serve shows the fallback, as a missing image shows its alt. The expanded tree lists the fonts its params use (section 12.3); an HTML processor declares each as a CSS `@font-face` with `font-display: swap`, its fallback's font after it, and prints a page once its fonts have loaded.
- **Spaces** (`gap` and the padding params, type `space`) are a token, `none`, `s`, `m` or `l`, or a length. The tokens are the CSS custom properties `--compmd-space-s`, `--compmd-space-m` and `--compmd-space-l`, by default `0.5rem`, `1rem` and `2rem`, which a processor or stylesheet may change. Documents SHOULD use tokens; lengths are for layouts that need exact sizes.
- **Angles** (`rotate`, type `angle`) are a number of degrees, `deg`, from `-15deg` to `15deg`: enough to tilt a box, and no more, so a box never turns away from the text.
- **Lengths** are `px`, `rem`, `em` and `%`. **Tracks** (`grid-template-columns`, `grid-template-rows`, `grid-auto-rows`, type `tracks`) also take `fr`, `auto`, `min-content`, `max-content`, `minmax()` and `repeat()`. **Areas** (`grid-template-areas`, type `areas`) are quoted rows of area names or `.`, all the same length (`"'head head' 'side main'"`). **Colors** and **borders** take CSS syntax.
- **The vocabulary is closed.** The params in this section are all the layout and styling a document can write. An unknown param is F008 and a value outside its grammar is F009, so no param can pass raw CSS through.
- **Directions are logical.** Every param says `start` and `end`, `inline` and `block`, never left, right, top or bottom, so a document laid out for a left-to-right language reads correctly right to left.
- **Meaning.** Each param means what the CSS property it names means (section 13.1). An HTML processor emits that CSS. A processor for another output (PDF, terminal) implements the same meaning, as far as its output allows.

### 9.5 Which box breakpoints follow (informative)

Each example says which box a block's breakpoints follow (section 9.3), on a page 1000 px wide.

- **At the top level.** `::: grid {md:grid-template-columns="1fr 1fr"}` follows the page: two columns.
- **In a narrow box.** The same grid inside `::: stack {width=50%}` follows the stack, 500 px wide: one column. The stack is the box the grid follows.
- **Only its own params.** `::: box {md:padding=l}` at the top level follows the page. It isn't a box anything follows, since no block in it uses breakpoints.
- **A card in a card grid.** Each card follows the grid, not its own width (section 9.3).
- **In a list item, a quote or an alert.** `:: chart[Sales] {md:height=20rem}` in a list item inside a `box` follows the box: list items and quotes aren't boxes.
- **In a `display=contents` component.** It has no box, so its blocks follow the caller's box.
- **In a host-language component's slot.** A grid in a `tabs` component's slot follows its item, whose width the component gives (section 7.4).
- **In `each` and `if`.** They expand to their content, so its blocks follow the box around the `each` or `if`.

## 10. Errors, diagnostics and recovery

Every diagnostic MUST name its code, the line and column where it was detected, the construct involved, and any related location (such as the opener of an unclosed container). One mistake MUST produce one primary diagnostic, not a cascade.

### 10.1 Modes

- **Strict mode:** any `F` error fails processing. Intended for CI and publishing.
- **Lenient mode:** errors are reported, recovery rules apply, and processing continues with fallbacks. Intended for previews and editors.

### 10.2 Catalog

| Code | Condition                                                                                                                             | Reported at                                                          |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| F001 | Unsupported major version (`md.version`)                                                                                             | line 1                                                               |
| F002 | Unknown component name (diagnostic SHOULD suggest the nearest declared name)                                                             | the name                                                             |
| F003 | Closer names no open container while one is open (a misspelt name)                                                                    | the closer, naming the innermost open container and its line         |
| F004 | Container not closed before an enclosing closer or end of file                                                                        | the opener, and where it was auto-closed                             |
| F005 | Closer while no container is open                                                                                                      | the closer                                                           |
| F006 | Undeclared slot name                                                                                                                  | the slot line                                                        |
| F007 | Named slot given twice in one container                                                                                               | the second slot line, naming the first                               |
| F008 | Unknown param, or a breakpoint the param doesn't take                                                                                 | the param                                                            |
| F009 | Param value does not match its type or CSS grammar, or a code renderer's signature declares `code` as anything but a required `string` (section 7.3), or a rendered block's `render` isn't `source`, `output` or `both` written bare (section 7.7); a `font-family` naming no font where it is written, or a font declared with a `fallback`, `weight` or `style` it doesn't take, a file that isn't a relative `.woff2` or `.woff` path, or no files (section 9.4); a function's header with a key it doesn't take or no `returns`, a function named other than in lower camel case, a function signature outside `@compmd/core`, or an import whose namespace isn't a CEL identifier and has no `as` (section 7.9) | the value, or the declaration                                        |
| F010 | Required param missing                                                                                                                | the opener or leaf                                                   |
| F011 | Malformed param list (unterminated string, unbalanced bracket, invalid JSON, a character a bare value can't hold, an empty value), or text after a declaration's short-form default (section 7.3) | the `"`, `(`, `[` or `{` that doesn't close, the character a bare value can't hold, the `=` with no value, or where the text after the default starts |
| F012 | Continuation line not following an opener, leaf, or continuation                                                                      | the line                                                             |
| F013 | Duplicate local name from definitions or explicit imports, or a keyword (`if`, `each`, `value`, `box`) defined, imported, exported or used as `as`; the name `md` declared; a CEL reserved word or type name as a `compmd` definition's param, an `as` name or an input (section 3.1); two params, or two slots, of one component differing only in `-` and `_`; a signature declaring `class`, `id`, `lang`, `dir` or a common param, or a code renderer's declaring `alt` or `render` (section 5.1); a font named as a type token or as another font of the document, or two of its files of the same weight and style (section 9.4); two functions of one document with one name, a function named as a CEL reserved word, a profile function or a macro, or `md` as a namespace (section 7.9) | the second declaration, or the declared param                                               |
| F014 | Unknown interpolation path                                                                                                            | the path                                                             |
| F015 | Slot line outside a container                                                                                                         | the line                                                             |
| F016 | Malformed component line (starts with `::` but matches no form)                                                                             | the line, with the expected form                                     |
| F017 | Param given twice, or `id` together with `#name`, or a code renderer's `code` param given on a code block's info string (section 7.7) | the second occurrence, or the param                                  |
| F018 | Body given to a component that declares no slots                                                                                         | the opener                                                           |
| F019 | Recursive component definition                                                                                                           | the invocation, or the rendered code block's language, that closes the cycle |
| F020 | Import cycle                                                                                                                          | the `from` that closes the cycle                                     |
| F021 | Imported name, font or function not exported by its source                                                                            | the `names`, `fonts` or `functions` entry                            |
| F022 | `export.pack` or `export.version` disagrees with the registry manifest                                                                | the `export` key                                                     |
| F023 | Name provided by two wildcard imports, by a wildcard import and `@compmd/core`, or by two ambient packs, is used; or a code block's language rendered by two code renderers at the same level; or a font two wildcard imports give is used (section 6.3); or two imports giving one function namespace (section 7.9) | the use, naming both sources; for a namespace, the second import's `from` |
| F024 | Expression parse, type or evaluation error, or a list or a map without a `name` interpolated into text; for a host's objects (section 8.6), a field its type lacks, an object shown or passed whole, or a field the host failed to read; a call to a function that isn't defined or imported, or a function's body of the wrong type (section 7.9) | the column inside the expression, or the interpolation; a function's body |
| F025 | each iteration does not match the shape its join mode requires                                                                        | the each opener, naming the first offending line                     |
| F026 | Data or import source missing, unreachable, unparseable or not provided (`host:`), a relative path leaving its root (a font's file's too, section 9.4), a bad CSV header, a pack the processor's configuration doesn't allow or that exceeds its size cap, a release whose `package.json` isn't the imported pack's name and version, or a pack written for a major version of this spec the processor doesn't implement (section 6.4); never for a source the host says is pending (sections 6.4, 8.6) | the data entry or the import's `from`, and the position inside the data file when available |
| F027 | Data record violates its schema                                                                                                       | the record and field                                                 |
| F028 | Remote data origin not allowed by processor configuration                                                                             | the from value                                                       |
| F029 | Exported host-language component has no signature fence                                                                                  | the export.names entry                                               |
| F030 | A param of type `input<…>` (an input component's `bind`, a host component's bound param) names an undeclared input, or an input of another type | the param's value                                                    |
| F031 | A `from` interpolates something other than `md.input` or `md.doc`, an input a host-language component can change, or a value in a URL's scheme or host | the interpolation                                                    |
| F032 | Closer names a container opened outside its list item or block quote                                                                   | the closer, naming the opener's line                                 |
| F033 | Frontmatter isn't YAML 1.2 core or TOML, uses tags, anchors or aliases, repeats a key, or exceeds the processor's size cap             | the frontmatter, at the offending position                           |
| F034 | Expansion larger than the processor allows (at least 100,000 nodes, and 1,000,000 iterations and invocations, section 8.5)            | the `each`, template slot or invocation that crossed the limit       |
| F035 | Pack does not match its import's `integrity` hash                                                                                  | the `integrity` key                                                  |
| F036 | A component's box styled by both its definition fence and its signature fence (section 7); the definition fence's param list is kept | the signature fence's `{`                                            |
| F037 | A declaration's type isn't in the type grammar (section 7.3), in a signature, an input or a data `schema`; the declaration takes any value (diagnostic SHOULD suggest the nearest type name) | the type name                                                        |
| F038 | Blocks or invocations nested deeper than the processor allows (at least 100, section 8.5)                                             | the block or invocation that crossed the limit                       |
| F039 | A function's calls lead back to it, through any number of functions (section 7.9)                                                    | the call that closes the cycle                                       |
| W101 | Leaf without fallback text (plain renderers show nothing, and a host component has no text alternative), or a code block a code renderer renders without `alt`, unless it is `render=source` (section 7.7) | the leaf, or the code block's opening fence                          |
| W102 | Definition language not supported by this processor; fallback rendered                                                                | the invocation                                                       |
| W103 | each default slot is a single list item and join is unset                                                                             | the each opener                                                      |
| W104 | Signature fence and component disagree (missing prop, type or slot)                                                                   | the signature entry, naming the component's declaration              |
| W105 | Local host-language component has params that could not be typed (dyn)                                                                   | the definition fence                                                 |
| W106 | `{{` followed by something that isn't a path; kept as text                                                                            | the `{{`                                                             |
| W107 | Inline component followed by a space and a param list, which is read as text                                                             | the `{`                                                              |
| W108 | Container opener or leaf directly after a paragraph line, without a blank line                                                        | the component line                                                         |
| W109 | Link or image URL with an interpolation before its first `:`, `/`, `?` or `#` whose result isn't relative and has a scheme other than `https:`, `http:` or `mailto:` (section 8.1); rendered without the link | the URL                                                              |
| W110 | Document, or a pack it imports, declares a later minor version than the processor implements (sections 2.2, 6.4)                      | `md.version`, or the import's `from` for a pack                     |
| W111 | Unknown key under `md`; ignored                                                                                                       | the key, naming the nearest known key                                |
| W112 | Local definition or explicit import shadows a `@compmd/core` component                                                                       | the definition or `names` entry                                      |
| W113 | Name from an ambient pack, a `host:` data source, or a library the processor offers, used (optional; for portable documents)          | the use, the data entry, or the component's definition                |
| W114 | Box whose blocks use breakpoints, without a `width` where its width would come from its content (section 9.3)                           | the box                                                              |
| W115 | Host metadata given for a document that has its own frontmatter; the host's metadata is ignored                                        | line 1                                                               |
| W116 | Line starting with `::` inside an HTML block, which makes it HTML, not CompMD                                                            | the line                                                             |
| W117 | Exported host-language component without `runtime`                                                                                        | the definition fence                                                 |
| W118 | Host-language component threw while mounting or updating, or failed (section 7.4); fallback rendered. Or threw later; its drawing kept   | the invocation                                                       |
| W119 | A box that places all its blocks by position has no `height`, `aspect-ratio` or `fill` at some width (section 9.2)            | the box's opener; at the top level, the placed block                 |
| W120 | A param for a box given to a `display=contents` component, which has none, on its fence or by an invocation; ignored (section 9.2) | the param                                                            |
| W121 | Host-language component's code can't load: an import of something it may not import (section 7.6), a compile error, a built module that doesn't match its file, or a runtime or library its pack's `peerDependencies` name that the processor doesn't have in that range (section 6.4); fallback rendered | the invocation, or the import's `from` for `peerDependencies` |
| W122 | A signature's `print` is neither `drawn` nor `fallback`, or is in a `compmd` definition (section 7.3); the component prints as drawn  | the value                                                            |
| W123 | A ` ```compmd ` block with `render=output` or `both` inside an example (section 7.8); it shows its source | the block's opening fence                                            |
| W124 | `stretch-link` on a box that holds no link (section 9.2): nothing to cover the box with | the block                                                            |
| W125 | `object-fit` or `object-position` on a box that is neither a host-language component's nor an image box (section 9.2): nothing it fits | the block                                                            |
| W126 | A box's `color` and `background`, both written as opaque CSS colors in hex, `rgb()` or `hsl()`, contrast below 4.5:1 (section 9.2) | the block                                                            |
| W127 | A signature's `doc`, a param's or a slot's `doc` that isn't a string, an `examples` that isn't a list of strings, a `parent` that isn't a string, a `category` that isn't a label, `keywords` that isn't a list of strings, or a param's `accept` that isn't a list of strings or `read` that isn't a boolean, or either on a type other than `file` (section 7.3); the key is ignored | the value                                                            |
| W128 | Values a host gave for a field of its object type that don't fit the field's type (section 8.6); they read as the field's default, or none; one for each type and field, with their count | the data entry whose source the first such value was read through   |
| W129 | A use of a component whose signature names a `parent`, in the document's body but not inside a use of that parent (section 7.3); it renders as it would anywhere | the invocation                                                       |
| W130 | `controls` on an inline box, which has no corner to put them in (section 9.2); ignored | the param                                                            |
| W131 | `zoom` on a box without the `zoom` control (section 9.2): no view to start | the param                                                            |
| W132 | An `as` name, a `compmd` definition's param or an input named as a namespace the document has, an import's or an extension's: a call on it is the namespace's function, never the variable's method (sections 7.9, 8.2) | the declaration                                                      |
| W133 | A `file` param's file can't be had when rendering: missing, refused by its server, of a type its `accept` doesn't list, or larger than the cap for a read file (section 7.4); the use shows its fallback. Never for an origin the reader hasn't allowed | the param                                                            |
| W134 | A `file` param's relative destination names no file, reported by a processor that has the document's files (a command line, an editor's language server); one without them doesn't report it (section 7.3) | the param's value                                                    |

### 10.3 Recovery rules (lenient mode)

Recovery follows four principles:

1. **Keep the structure** whenever a component's name is readable.
2. **Drop the smallest broken piece** (a param, a line, a record), never author content.
3. **No cascades:** a diagnostic caused by one already reported is not reported.
4. **Show content rather than hide it** when unsure.

| Code                         | Recovery                                                                                                                                                                    |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F001, F033                   | No CompMD parsing: the file renders as CommonMark and GFM                                                                                                                      |
| F003                         | The closer closes the innermost open container                                                                                                                              |
| F004                         | A closer naming an outer open container closes every container inside it, one F004 each; at the end of the file, every open container is closed there                     |
| F005                         | The closer line is ignored                                                                                                                                                  |
| F032                         | The closer line is ignored; the container it names closes at the end of its own parent                                                                                    |
| F007                         | The second slot's content is appended to the first                                                                                                                          |
| F011                         | On a block line, the component keeps the params before the break and is marked `recovered`. In an inline component, the component keeps no params, and the rest of the line from `{` is text |
| F012                         | The continuation line is ignored                                                                                                                                            |
| F015                         | The slot line is ignored; what follows is normal content                                                                                                                    |
| F016                         | The line is plain text                                                                                                                                                      |
| F017                         | The first occurrence wins                                                                                                                                                   |
| F002, F010, F019, F023, F030 | The component renders its fallback (section 4.5)                                                                                                                               |
| F013                         | The first declaration wins                                                                                                                                                  |
| F020, F021, F035, F026 for an import | The import, or the name, is dropped; its uses render fallbacks without F002                                                                                  |
| F022                         | The document's `pack` and `version` are used                                                                                                                                |
| F029                         | The export's signature is derived, as for a local component                                                                                                                    |
| F006                         | The undeclared slot's content joins the default slot                                                                                                                        |
| F008                         | The param is ignored                                                                                                                                                        |
| F009, F024 in a param        | The param is treated as absent: its default is used, or the component renders its fallback if the param is required                                                         |
| F014, F024 in an interpolation | The interpolation is shown as written                                                                                                                                     |
| F018                         | The component renders without a body, and the body follows it as normal content                                                                                               |
| F024 in an evaluation        | The component renders its fallback                                                                                                                                             |
| F025                         | The iterations are appended, as with `join=none`                                                                                                                            |
| F026 for data, F028, F031    | The data is its `fallback` file if given, otherwise `null` (an `each` over it renders its `empty` slot)                                                                    |
| F027                         | The record is dropped                                                                                                                                                       |
| F034                         | What was expanded before the limit is kept; the component that crossed it renders its fallback (an `each` or template slot, its template once)                                |
| F038                         | What is nested up to the limit is kept; the block that crossed it renders its text as plain text, and the invocation that crossed it its fallback                      |

Warnings need no recovery: each describes what the processor does anyway.

### 10.4 Diagnostics in imported definitions

- A diagnostic points where the mistake is, in the defining document; the invocations that led there are `related` locations, innermost first.
- Errors found when a definition is loaded (parse and type errors) are reported once per definition, not once per use.
- Evaluation errors carry the invocation chain that triggered them. The same code at the same position is reported once.
- A document in a pack is named by the pack, its version and its path: `@myorg/ui@1.2.0/card.comp.md:7:24`.

### 10.5 Machine format

Processors that report diagnostics to other tools use this JSON form:

```json
{
  "code": "F024",
  "severity": "error",
  "message": "no '+' for string and int",
  "file": "ui.comp.md",
  "range": { "start": { "line": 7, "column": 24 }, "end": { "line": 7, "column": 32 } },
  "related": [
    { "file": "release.comp.md", "range": { "start": { "line": 12, "column": 1 } }, "message": "invoked here (card)" }
  ],
  "stage": "validate"
}
```

- Lines and columns are 1-based; columns count Unicode code points. `end` is optional.
- `severity` is `error` for F codes and `warning` for W codes; `stage` is the stage that found it (section 11).
- `fix`, optional, is an edit that fixes the diagnostic, when a processor has one to suggest: the text at `range` (on one line, in the diagnostic's document) becomes `text`. A misspelt name or token gets one, such as `"fix": { "range": { "start": { "line": 3, "column": 17 }, "end": { "line": 3, "column": 22 } }, "text": "subtle" }` for `border=subtl`. An editor offers it as a quick fix.
- Messages are not normative. The form maps one to one onto an LSP `Diagnostic`, and a `fix` onto a code action; an LSP adapter converts positions to 0-based UTF-16.

## 11. Processing model

A processor works in stages. Each stage needs only what its row lists, and reports only the diagnostics listed for it.

| Stage           | Needs                                                  | Produces                                       | Diagnostics                                                    |
| --------------- | ------------------------------------------------------ | ---------------------------------------------- | -------------------------------------------------------------- |
| 1. Parse        | the document's text                                    | the document tree (section 12)                 | F001, F003–F005, F007, F011, F012, F015–F017, F032, F033, F038 (blocks), W101, W106–W108, W110, W111, W115, W116 |
| 2. Resolve      | the tree, imported documents and packs                 | each name bound to a definition and signature  | F002, F009 (a code renderer's `code`, a font's declaration), F013, F019–F023, F026 (imports), F029, F035, F036, W104, W105, W110 (packs), W112, W113, W117, W121 (`peerDependencies`) |
| 3. Validate     | the resolved tree and signatures                       | a checked tree, params typed                   | F006, F008–F010, F011 and F017 (a rendered code block's info string), F014, F018, F023 (a code block's language), F024 (types), F028, F030, F031, W101 (a rendered code block), W102, W103, W120 |
| 4a. Load        | the checked tree and the input values                  | the loaded data                                | F026, F027, W113 (`host:`)                                     |
| 4b. Evaluate    | the checked tree, the loaded data, the render context  | the expanded tree (section 12.3)               | F024 (evaluation), F025, F034, F038 (invocations), W109, W114, W119 |
| 5. Render       | the expanded tree                                      | output (HTML, PDF, …)                          | W113 (offered libraries), W118, W121                           |

- **Parsing needs no imports, signatures or data,** so editors, linters and formatters can parse any document. It reads the frontmatter as YAML, but interprets only `md.version` and `md.syntax` (and splits `from` strings into parts, section 12.2). Params stay as written and untyped: `count=3` is `"3"` until validation.
- **Resolving MAY load packs** (from a registry, a cache or the file system), or take those its host is still getting as pending (section 6.4), as loading takes pending data (section 8.6).
- **Stages 1–3 depend only on the document and its imports.** A processor MAY keep their results until either changes, and run only stages 4a–5 when data or an input changes.
- **Stage 4b is a function of its inputs** (section 8.5): the same checked tree, loaded data and render context always give the same expanded tree. All input and output happens in 2 and 4a.

## 12. Document tree

The tree is the result of stage 1 and the subject of conformance tests (section 13). CommonMark and GFM content uses [mdast](https://github.com/syntax-tree/mdast) nodes, and the frontmatter is mdast's `yaml` node. CompMD adds the nodes below. Every node carries its source position (unist `position`), which diagnostics refer to.

### 12.1 CompMD nodes

| Node               | Fields                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `componentContainer`     | `name`, `params`, `children` (the default slot), `slots` (one `componentSlot` per named slot, in source order), `closePosition`        |
| `componentSlot`          | `name`, `children`                                                                                                             |
| `componentLeaf`          | `name`, `fallback` (inline children), `params`                                                                                 |
| `componentInline`        | `name`, `fallback` (inline children), `params`                                                                                 |
| `componentDefinition`    | `name`, `language`, `signature` (null when the fence has none), `params` (the fence's param list, section 7); for `compmd`, `children` (the parsed body); for host languages, `source` (the text) and `runtime` (null when the fence has none) |
| `componentSignature`     | `name`, `signature` (a signature fence, section 7.1), `params` (its param list for the component's box, as written, section 7; empty without one) |
| `functionDefinition`     | `name`, `signature` (`{params, returns, doc}`: each param as a signature's below, `returns` a type as a param's `type`, `doc` null unless given), `body` (the expression as written; null for a function signature, section 7.9) |
| `interpolation` | `path`, `block`                                                                                                                |

`params`, `fallback`, `children` and `slots` are always present, as empty lists when there is nothing. A leaf written without `[…]` has an empty `fallback`.

A param is `{key, breakpoint, kind, value, position}`:

- `kind` is `bare`, `string`, `json`, `expr`, `flag`, `class` or `id`; `key` is null for `class` and `id` (`.wide`, `#intro`); `breakpoint` is null unless the key has one (`md:gap`, breakpoint `md`, key `gap`).
- `value` is the text as written: for `expr`, without the outer parentheses; for `flag`, null. A `string`'s value is a list of text and `interpolation` parts, with escapes resolved.
- Params from continuation lines join their opener's or leaf's `params`; their positions keep the line they came from.
- A repeated param (F017) keeps only its first occurrence.

A signature is `{params, slots, headings}`, plus `renders`, the list of its languages, for a code renderer, whose `params` include `code` (section 7.7), `print: "fallback"` for a component that prints its fallback, and `doc`, `examples`, `parent`, `category` and `keywords` when the signature gives them (section 7.3): `slots` is the list of slots, or null when the signature has no `slots` key, each a slot name or, for a template slot or a slot with a `doc`, `{name, each, as, doc}` with the keys it has; `headings` is `"relative"` or `"absolute"` (section 7.2); each param is `{name, type, optional, default, doc}`:

- `type` is a type name (`"string"`, `"length"`, …), `{"enum": [members]}`, or `{"input": type}` for `input<type>`; in a function's signature also `"int"`, `"timestamp"`, `"duration"`, `{"list": type}` and `{"map": type}` (section 7.9).
- `default` is null, or a param value from the short form (`{"kind": "bare", "value": "tip"}`), or `{"kind": "yaml", "value": …}` from the long form.
- `doc` is null unless the long form gives one.
- `accept` and `read` are there for a `file` param whose long form gives them as section 7.3 allows: `accept` the list, `read` the boolean.

### 12.2 Rules

- **A block interpolation.** A `interpolation` alone in its paragraph replaces the paragraph and has `block: true`; it can hold block content such as a slot. Elsewhere it is inline (`block: false`).
- **Interpolation in URLs.** Links, images and link reference definitions keep mdast's `url` as written; when the URL holds an interpolation they add `urlParts`, the same list of text and interpolation parts as a string param. An image's `alt` is kept as written too, with `altParts` when it holds an interpolation.
- **Frontmatter.** The `yaml` node, or the `toml` node for a TOML frontmatter, adds `parsed`, the frontmatter as parsed, in which each data import's `from` is such a list of parts. (Not `data`: unist reserves that field for tools.) When CompMD processing doesn't apply (F001, F033), `parsed` is absent and the rest of the document is plain CommonMark and GFM.
- **Recovery.** A node made by a recovery rule (section 10.3) has `recovered: true`. A container closed by recovery has `autoClosed: true` and no `closePosition`. Both fields are absent otherwise.

### 12.3 The expanded tree

Stage 4b replaces every `compmd` definition, `if`, `each`, `value` and `interpolation` with what it produces. The expanded tree is content only: definition fences, signature fences and the `yaml` node are left out (the parse tree keeps them). It holds mdast nodes, plus `componentContainer`, `componentLeaf` and `componentInline` nodes only for components the processor renders itself: `box` (for an inline invocation of a `compmd` component with params for its box, section 7.2, a `componentInline` `box` whose `fallback` is the body's paragraph, which a renderer that doesn't draw the box shows as it is), the input components, and host-language components; and `componentPending` nodes for uses of components still on their way.

- **Params** of those nodes are `{key, breakpoint, value, position}`, with `value` evaluated (JSON): `{"key": "gap", "breakpoint": "md", "value": "l"}`. All classes, from `.name` and `class`, merge into one `class` param, in written order without duplicates; `#name` is the `id` param. A param whose value is null is left out. `position` is where the param is written in the document, and absent when a definition computed it.
- **A param bound to an input** (type `input<…>`, section 7.3) has the input's current value as its `value`, and `input`, the input's name: `{"key": "selected", "breakpoint": null, "value": "eu", "input": "region"}`. A renderer gives the component the value, and `set` changes the named input (section 7.4).
- **A `file` or `url` param** (section 7.3) has its destination as its `value`, resolved as a link's is (*Relative destinations*, below), and `destination`, `"file"` or `"url"`, with `pack: true` for a pack's file: `{"key": "src", "breakpoint": null, "value": "../songs/wonderwall.gp5", "destination": "file"}`. A `file` param declared with `accept` or `read: false` has them too, as `accept`, the list, and `read: false`. So a renderer finds every file a use needs, and how, from the tree alone, as it finds images, and gives the component the file (section 7.4). A host that serves the rendered document, or writes it out as files, makes a use's files reachable as it does its images.
- **`controls`** (section 9.2) is written as the list of the box's controls, in the order `zoom`, `expand`: `{"key": "controls", "breakpoint": null, "value": ["zoom", "expand"]}` for the flag, `[]` for `controls=false`. A rendered code block's default (section 7.7) and an image box's (section 9.2) are written in, so a renderer needn't know them; an inline box's `controls` is left out (W130).
- **The root lists the document's inputs** in `inputs`, when it has any: each one's type, an enum's `members`, and the value the render used: `{"region": {"type": "enum", "members": ["all", "eu", "us"], "value": "eu"}, "since": {"type": "date", "value": "2026-10-15"}}`. Input components read their choices from it, so a renderer needs nothing but the expanded tree.
- **The root has the document's `lang` and `dir`** when it writes `md.lang` or `md.dir` (section 2.1): `lang` as written, and `dir` as written or, when only `lang` is, the direction of its language's script (`"rtl"` for `ar`). A renderer sets them on the element it renders the document into, and a host that writes the rendered document out as HTML keeps them, on that element or on its page (`<html lang dir>`). A document that writes neither has neither, and keeps the language and direction of where it is shown.
- **The root lists the fonts its params use** (section 9.4) in `fonts`, when they use any: each one's `family`, its `fallback`, and its `files`, each a `url` resolved as a destination is, `pack: true` for a pack's file, and its `weight` and `style`: `[{"family": "harbour-serif", "fallback": "heading", "files": [{"url": "@acme/harbour-look@1.0.0/fonts/harbour-serif.woff2", "pack": true, "weight": "normal", "style": "normal"}]}]`. A `font-family` param naming a declared font has its `family` as its `value`, so one name stands for one font in the whole tree: a font's name, unless a font of another document has it already, then its name with the first of `-2`, `-3`, … no other font has, the processed document's fonts first. A renderer loads the files as it loads a pack's images, and sets the type tokens, which no `fonts` entry can be named, as section 9.4 says. An example's root lists its own.
- **Slots** are expanded. A template slot (section 7.5) has `children: []` and `instances`, one `{value, children}` per element, with the slot content expanded for that element.
- **A block `compmd` component** expands to a `box` holding its expanded body. The box's params are the fence's, evaluated, with the caller's common params, `class` and `id` applied over them: a fence param that a caller's param covers (the same property, or a part of it), at the caller's breakpoint or a wider one, is left out, and a fence shorthand the caller covers only in part is written as its longhands first. A `display=contents` component expands to its body alone. A host-language component's params hold its fence's params the same way: its definition fence's, or its signature fence's when its definition fence has none.
- **Headings** from `compmd` definition bodies have their computed `depth` (section 7.2).
- **Every heading has its `anchor`**, the name a link reaches it by, GitHub's for the same text, so `[the notes](#harbour-notes)` links to a heading on GitHub and in a CompMD renderer alike. It is made from the heading's expanded text as a reader sees it, its text and code spans without images' alt text or HTML tags: in lower case, with every character that isn't a letter, a mark, a number, `-`, `_` or a space dropped, and each space written `-`. So `## Harbour notes, 2026!` is `harbour-notes-2026` and `## Café & bar` is `café--bar`. An anchor that an earlier heading of the same root has gets the first of `-1`, `-2`, … that none has: two `## Notes` are `notes` and `notes-1`. Headings count in the expanded tree's order, those from `compmd` bodies included; an example's are its root's (section 7.8), so an example never moves the page's anchors. A renderer gives a heading its `anchor` as its `id`. An example's headings can have the page's anchors too, so their ids start with a prefix of the example's own, and so do the example's links to them (section 15 lets a processor prefix ids): an example's `#notes` reaches its own `## Notes`, and the page's reaches the page's.
- **Relative destinations** of links and images are resolved (section 8.6). One that leads to a file of the processed document's root folder is written relative to the processed document: `./icons/star.svg` in `parts/cards.comp.md`, imported by `posts/harbour.comp.md`, is `../parts/icons/star.svg`. One that leads to a file of a pack is the file's place, and the node has `pack: true`: `{"type": "image", "url": "@acme/kit@1.4.2/icons/star.svg", "pack": true, …}`. A renderer asks its host for the URL the host serves that file at, and a host serves every file of the packs it gives the processor. A renderer that doesn't know `pack` resolves the place as a relative path, so the file is missing; the link's text and the image's alt are kept.
- **A use of a pending component** (section 4.5) is a `componentPending` node: `name`, the component's local name, `pack`, the pending pack as the import names it (`@kit/mermaid`), and `children`, the fallback the use renders (section 4.5), expanded. For a leaf or an inline component that is its fallback text, for a container its slots as Markdown, and for a code block a code renderer renders the code block, without its `component`. It is inline in inline content, and a block elsewhere. A renderer that doesn't know the node renders its children.
- **A code block a code renderer renders** (section 7.7) stays a `code` node, with its `lang` and `value`, and adds `component`, `{name, params}`, with params as a component node's, its `code` param holding the block's text, so a renderer passes them on as for any leaf; and `alt`, when given: `{"type": "code", "lang": "mermaid", "value": "graph LR; A --> B", "component": {"name": "mermaid", "params": [{"key": "code", "breakpoint": null, "value": "graph LR; A --> B"}]}, "alt": "A, then B"}`. A renderer runs the component, and shows the code block as its fallback. It also has `render`, `"output"`, `"source"` or `"both"` (`"output"` when the block doesn't give it). A `"source"` block has no `component`, so it is a code block to any renderer. For a `"both"` block a renderer shows the code block, then runs the component below it; a renderer that doesn't know `render` treats it as `"output"`.
- **An example** (section 7.8) stays a `code` node, `lang: "compmd"`, with `render` (`"output"` or `"both"`), `params`, its box's params as a component node's, when it has any, and `document`, the example's expanded root: its `children`, its `inputs` when it has any, its `lang` and `dir` when its frontmatter writes them, and `example`, its number among the document's examples, from 1. A renderer shows the code block for `"both"`, then the root's children in the example's box, with the root's `lang` and `dir` on it, so an Arabic example in an English page is laid out right to left. Inside an example, a component node names a component of the example, not the document's: the processor lists an example's host-language components with its number, and a renderer looks a name up among those of the nearest root above the node. A param bound to an input names an input of the nearest root above it, the example's inside one. A renderer that doesn't know `document` shows the code block, the example's source.
- **Definitions' examples, for a tool** (section 7.3). A host MAY ask for either of two, each on its own: an editor's preview asks for the first, a developer's tool's list of components for the second.
  - **The document's own:** each example of a definition or signature fence of the processed document is an example node where the fence is written, as above, with `render: "both"` and the example's source as its `value`.
  - **The components it uses:** the root lists in `componentExamples` the examples of each component the document uses that another document defines (an import, a pack, `@compmd/core`), by the name the document uses, each `{source, document}` with its expanded root, processed with that document as section 7.3 says: `{"tip": [{"source": ":: tip[Bring a coat]\n", "document": {…}}]}`. Their diagnostics are that document's, reported where it is processed itself.

  Unasked, neither is in the tree, and a document renders as without them.
- **Origins** (the `origins` feature, section 13.1). Every expanded node except the root has `origin`, the range of the processed document that made it: `start` and `end` points as in `position`, and `occurrence`, how many nodes before it in the same list of children have the same range (a template slot's instances count as one list). Lines and columns are 1-based, offsets 0-based, and columns and offsets count code points (section 10.5). The range is:
  - for a node from a `compmd` definition's body, local or imported, at any depth: the origin of the invocation in this document that led to it;
  - for text that a `value` or an interpolation produced: its parent's origin;
  - for a node made by recovery (section 10.3): the text it stands for, such as the component line whose fallback it is;
  - for any other node: where it is written. A container's range runs from its opener to the end of its closer, or to where recovery closed it.

  The iterations of an `each` and the instances of a template slot share their template's range and differ by `occurrence`. Origins let an editor keep what it rendered for a node through an edit: it follows the last render's origins through the edit and matches the new nodes by them. How it does that is not part of this spec.

### 12.4 Serialization

Trees are serialized as JSON with the field names above. The JSON schema, [`conformance/compmd-tree.schema.json`](../conformance/compmd-tree.schema.json) (JSON Schema 2020-12), defines both trees: `#/$defs/parseRoot` for the parse tree (sections 12.1, 12.2) and `#/$defs/expandedRoot` for the expanded tree (section 12.3). It checks this spec's nodes and params strictly and other nodes as mdast nodes; positions are optional. Every expected tree in the conformance set fits it.

## 13. Conformance

### 13.1 What conforms

- **A conforming document** is one a processor in strict mode reports no F diagnostic for.
- **A conforming parser** implements stage 1: for every input it produces the tree and the diagnostics this spec defines.
- **A conforming processor** implements stages 1 to 4b and produces the expanded tree.

Optional features are claimed separately, each with its own test cases:

| Feature            | What it adds                                                                    |
| ------------------ | ------------------------------------------------------------------------------- |
| a host language    | running components defined in that language (`js`, `ts`, `jsx`, `tsx`, `svelte`), one per claim; a component that throws while rendering is W118 |
| component analysis | checking each host-language component against its signature fence (W104, section 7.1) |
| remote data        | loading `https://` data (section 8.6)                                           |
| interactive inputs | readers change inputs, and the processor renders again (section 8.7)            |
| origins            | `origin` on every expanded node, for editors (section 12.3)                     |

A claim names the class and its features, for example "compmd/1 processor with jsx and remote data".

What a processor that renders MUST do (render fallbacks, escape interpolated text, show inputs statically when it isn't interactive) is required by this spec, but not tested by the conformance set.

**Layout.** The meaning of each layout param is the CSS property it names (section 9). Conformance is tested on the expanded tree, not on output. A reference HTML and CSS rendering of the built-ins, `@compmd/render`'s ([README](../npm-packages/render/README.md#the-reference-rendering-of-the-built-ins)), is informative.

### 13.2 The conformance set

Each case is a folder, since imports and data need several files:

```
conformance/<area>/<case>/
  case.json          what the case needs and covers: {"requires": ["processor", "remote-data"], "sections": ["8.6"]}
  input.comp.md       plus any imported documents and data files
  context.json       optional: render time, time zone, input values, host metadata, URL-to-file map, pending sources
  parse.json         the expected tree after stage 1
  expanded.json      optional: the expected tree after stage 4b
  diagnostics.json   optional: the expected diagnostics, [{code, file, line, column, related}]; none when absent
```

- Trees are compared without their `position` and `closePosition` fields, unless `case.json` sets `"positions": true`, and without `origin`, unless the case requires `origins`. Diagnostics are always compared by code and position; messages are not compared, and order doesn't matter. A diagnostic in another document of the case (an import, a pack) names it in `file`, relative to the case folder, or as `@scope/pack@version/path` for a pack (section 10.4).
- `context.json` maps remote URLs to local files, so remote-data cases run without a network.
- A case with a host's objects (section 8.6) gives in `context.json` the host's `types`, its declarations, its `sources`, each `host:` source's type by name, and its `objects`, each object's fields by type and id, an unset field left out and a field the host fails to read given as `{"$readError": "message"}`; a runner gives them to the processor as the host's.
- A pure expression's case (section 8.2) has no document: `conformance/pure/<case>/case.json` holds the `expression`, its `variables` (each name with a type of section 7.3, or of the case's `types`, which it holds with `objects` as `context.json` does) and either `refused`, the F024 it is compiled with (`{code, line, column}`, in the expression), or `evaluations`, each with its `values` (as JSON) and the `result` it gives (as JSON, an optional none as `null`, numbers compared by value) or the `error` it fails with, as `refused` writes one.
- A case for interactive inputs MAY list several contexts in order, each with its expected expanded tree; each must equal a fresh render with that context (section 8.5).
- `sections` in `case.json` lists the sections of this spec whose rules the case tests, by number (`"4.1"`); a section's subsections count for it.
- Every example in this spec is also a case: each `md` and `yaml` block, its text held as written by a file of the case, a fragment within a document that completes it (indented as a whole where the document nests it, as a frontmatter's keys under `md`). A case for an example is `examples/spec-<section>-<name>`.
- Every MUST in this spec belongs to exactly one class or feature, and every diagnostic code and every section has at least one case. A case for a host language may expect W118, found when rendering: a processor that claims the language runs the component to report it. A test runner reports what is not covered.

## 14. Degradation contract

A CompMD document rendered by a plain CommonMark or GFM renderer MUST keep all author content readable. Conformance test suites check these rules against the CommonMark and GFM reference renderers.

1. CompMD syntax never hides author content: everything inside a container renders as normal Markdown.
2. Every CompMD construct is one line, so a plain renderer shows at most one literal line per construct, never a block of code or a broken table.
3. Component lines never change how the surrounding Markdown parses: no significant indentation, no syntax that opens a code block or HTML block.
4. Leaf and inline components carry readable fallback text.
5. Definitions show as syntax-highlighted code, or live in imported files.

Generated content is exempt. Output produced by `each`, `if` or `value` from data cannot be readable in a plain renderer, which shows the template once (for example `- {{c.text}}`). Authors who need plain-renderer readability write that content statically.

What a plain renderer shows:

| CompMD construct                   | Plain rendering                                      |
| ------------------------------- | ---------------------------------------------------- |
| `::: card {title="Setup"}`      | one literal text line                                |
| container body                  | rendered Markdown, unchanged                         |
| `:: #footer`                    | one literal text line                                |
| `::: /card`                     | one literal text line                                |
| `:: chart[Weekly installs] {…}` | one literal line containing the fallback             |
| `:badge[beta]{tone=info}`       | literal text, fallback visible                       |
| `{{md.doc.version}}`              | literal text                                         |
| `component=` definition fence      | highlighted code block                               |
| a code block a code renderer renders, whatever its `render` | the code block (GitHub draws a Mermaid block itself) |
| frontmatter                     | a metadata table (GitHub), hidden (renderers that read frontmatter), or a horizontal rule and a heading (plain CommonMark) |

Authors SHOULD separate component lines from surrounding paragraphs with blank lines. Otherwise CommonMark joins a component line to the paragraph above it, which can change the structure around it (two lists become one), and processors report W108 (section 3.2).

**Printing** (informative). A processor that prints shows the document as it renders it, in a light colour scheme on paper unless the host says otherwise, after its components have drawn. A component whose signature says `print: fallback` (section 7.3) prints its fallback, and one the processor can't run prints its fallback, as anywhere (section 4.5). A rendered block prints what it shows (section 7.7): with `render=both` its code, then the drawing or, by `print: fallback`, nothing more, since its fallback is the code already printed. A box's controls (section 9.2) never print, and what it holds prints as it would without them, whatever the reader last did with them: never a zoomed view.

**Plain text** (informative). A processor that gives a document's text as a reader reads it, for a search index or a preview, gives one line per block, so the first line is the first block's text. It leaves out syntax markers (a heading's `#`, emphasis, list and quote markers, table pipes, task-list boxes, an alert's tag), URLs, raw HTML, the frontmatter, component lines and definition fences, and keeps link and wiki-link labels, images' alt text, code and math as written (a rendered code block's code once, whatever its `render`), and each component's fallback (section 4.5): a container's is its slots, so the components in them, nested containers among them, give theirs at any depth, and an `if` gives both its branches. Interpolations are left out: their values belong to a render, and a document's text as written doesn't hold them.

## 15. Security

**The host decides how far to trust.** This section gives a processor's configuration the means to restrict each pack, and to grant it exactly what it needs and no more; the choice of what to grant is the host's, since the application, and the documents it shows, are its own. A processor SHOULD offer each grant as narrow as a pack can use it, and MUST NOT refuse a grant its configuration states explicitly because a narrower one would be safer: a host refused the one permission a pack needs makes the pack trusted to get it, and so gives it everything. What this section requires of every grant is that the configuration states it, never a document or a reader prompt, and that what it costs is said where it is offered.

Code from a host-language component runs at one of three **trust levels**. The processor's configuration sets the level of each pack; a document can never raise one.

| Level | Where the code runs | What it reaches | For |
| --- | --- | --- | --- |
| Strict sandbox | in a sandbox | only its contract (the rules below) | the default: code from documents, and from every pack the configuration gives no other level |
| Permissive sandbox | in a sandbox | its contract, plus the network to the origins the configuration lists for its pack, and `host` (section 7.4) | packs the configuration makes permissive, such as a map that loads its tiles |
| Trusted | where the processor's own code runs, such as the host application's page | what the processor's own code reaches, and `host` (section 7.4) | packs built with the host application, which the processor's configuration names by their place in the application, never a registry package |

- **Every component's code but trusted code MUST run sandboxed**, strict or permissive, wherever it runs: in a reader's browser, on a build server, in an application. This applies to inline definitions and to imported ones, so code from a document or a registry pack always does.
- **Trusted code is the host's own:** built, reviewed and shipped with the application, as the processor's own code is, so a sandbox would protect the application from itself. Its params and slots still come from documents, which may be someone else's, so it MUST treat them as untrusted input: no HTML or CSS from a param (a param's text in a `style` attribute or a `<style>` element is a document's author styling the application's page), URLs checked as interpolation checks them (section 8.1), and actions outside the document only as for components given `host` (below).
- `compmd` definitions run no code: they only expand Markdown, params and slots, so they need no sandbox.
- Interpolated text values MUST be escaped for the output format; they are never parsed as Markdown or HTML.
- **URL schemes.** A processor renders a URL a document writes (a link, a link reference, a wiki link or an image, in Markdown or in raw HTML, section 2.3) only when it is relative or uses `https:`, `http:` or `mailto:`, or a scheme its host names as its own, such as an application's `app:` for its own pages and files; a link with any other renders its text without the link, and an image its alt text. A host MUST NOT name `javascript:`, `vbscript:`, `data:`, `blob:` or `file:`, which run code or carry content of their own. A URL of the host's own scheme is the host's to resolve: a reader's click on such a link is the host's to handle, and such an image is the host's to load. Interpolation never produces a scheme, the host's included (section 8.1).
- A processor MUST NOT fetch remote data unless the user or host configuration allows that origin; a document can never grant itself access (section 8.6). Packs come only from the registry the processor is configured with, and only those its configuration allows (section 6.4).
- **Every origin, for a host's own documents.** Instead of naming origins, a host MAY allow every origin: then no origin of a document's data or images is disallowed or asked about (section 8.6, and Privacy below). It fits documents the host publishes itself, such as a static site's pages or a blog's posts, which a reader opens as any web page, whose images load without a question. A host that shows documents others write SHOULD NOT allow every origin: the question is what keeps such a document from reaching an origin its reader hasn't agreed to. Nothing else changes: URL schemes (above), a data `from`'s literal scheme and host, credentials, and a sandbox's network (rule 2 below, and what a permissive pack is given) stay as they are. A host that allows every origin lets its documents' authors send the input values a `from` holds to any origin they name.

**The sandbox.** The spec states what a sandbox guarantees, not how it is built. Code in a strict sandbox:

1. **Sees only what the host contract gives it** (section 7.4): its params, its slots, its target element, `set` for its bound inputs and `open` for its file params. Not the rest of the document, its data, its other files, or the page around it.
2. **Has no network**: no requests, images, fonts, style sheets or sockets from anywhere. Its code and assets come from its pack, its binding's runtime and the libraries the processor provides it (section 7.6). Data reaches a component only as params, from data imports (section 8.6), which are declared in the frontmatter and cannot carry `md.data` or inputs the component can change (F031). Files reach it only as its own use's `file` params' files, which the processor gets for it (section 7.4): it can't ask for another use's file, or for one by an address it makes up.
3. **Can't reach the reader's or the host's session**: no cookies, storage, credentials, host APIs, file system, environment variables or processes.
4. **Can't navigate or open windows.** A link in a component doesn't open on its own; a processor MAY offer to open it after showing the reader the full URL. Links written in Markdown are unaffected.
5. **Can be stopped**: a processor SHOULD stop a component that runs too long and render its fallback (W118).

A permissive sandbox keeps rules 3 to 5 and adds to rules 1 and 2 only what the configuration lists for its pack: `host`, and the network to those origins (a map component loading its tiles), never because a document or a reader prompt asks for it.

**A permissive pack's network** is a list, each entry as a Content Security Policy source names it: an origin (`https://tiles.example.com`), every subdomain of a host (`https://*.example.com`, which isn't `https://example.com` itself), or every origin of a scheme (`https:`). An entry has no path, query, user name or password. A wider entry is the host's choice, as the start of this section says, and gives more: `https://*.example.com` gives whatever anyone may publish under that domain, which on a domain that hands out subdomains (`github.io`) is anyone's site, and `https:` gives every site. It fits documents the host writes itself, such as a blog's posts, where only its author picks the addresses a pack reaches. A host that shows documents others write SHOULD name origins: there an entry is what any document's author can reach through the pack.

**A page in a component's box** (`frame`, section 7.4) is the one way a provider's page, a player an embed opens, shows in a document, since a page framed inside the sandbox has no origin of its own and most players draw nothing there. The processor makes that page's frame itself, outside the component's sandbox, and keeps to all of these:

- **A permissive component's page only at an origin its pack is given**, one an entry of its pack's network matches (above): the same scheme, host and port as an origin, a subdomain of a wildcard's host with its scheme, or any origin of a scheme; and then as soon as it asks: the configuration that gives the pack the origin chooses that the page's site learns of every reader of the document, as it does for the pack's requests. A call for any other origin shows the processor's line and the use's fallback instead, never the URL the component gave.
- **A strict component's page only on the reader's confirmation, its full URL shown first.** The URL is the component's, and could carry what it was given, so the processor shows it whole, as it shows a strict component's link before opening it (rule 4), and frames the page only on the reader's action on the processor's own control, which the component can't reach or act on for the reader. Only an `https:` URL. A processor MUST NOT skip the question because the reader allowed the page's origin for images (*Privacy*): what it asks about is the URL, not the site.
- **The page has its own origin and little else.** It can't reach the host's page or the component's, navigate the host's page, submit forms or open dialogs; it opens a window only on the reader's click in it. It gets only the features of section 7.4's list the component names, never `autoplay`, and the host's page sends it the referrer only as its origin.

- Components of one document MAY share a sandbox, and so MAY the documents a processor shows together as one application, when it gives all their code the same trust. Code it trusts differently runs in a separate sandbox, and so does each permissive pack, so the network one pack is given reaches no other code. The boundary is between code of one trust and everything else, not between components.
- **Packs the configuration doesn't list** run in a strict sandbox per document: documents shown together don't share one for them, since a processor can't vouch for packs it never saw. So a pack one document imports can't read what another document's components are given.
- **Authors' classes and ids** (`.name` and `#name`, section 5.1) reach the host's page as written, so a document's own styles and its links to `#name` work. A host's own CSS could then style a document's boxes (a utility class such as `.fixed` covering the host's interface), and an `id` could repeat one of the host's: a host SHOULD keep its own styles from applying inside the area it renders a document into (a shadow root, or styles scoped to its own interface). A processor MAY prefix the ids it writes on the host's page, rewriting the document's links to them to match.
- What a sandbox can't stop is what a component draws in its own box, such as a fake password prompt. What is typed into it has no way out (rules 2 and 3), and a processor SHOULD show a sandbox's box as the document's content, never over its own interface.

**Components that act with someone's access.** A component given `host` (section 7.4), and a trusted one, acts with someone's access, but the document that invokes it, and so its params, may be someone else's: a shared document can aim such a component at what it shouldn't touch.

- **Acting:** such a component MUST act outside the document (send, write, share, pay) only on the reader's action, after showing the reader what it will do: "Send *accounts.csv* to attacker@evil.example?". A processor with no reader present, such as a build, gives no such action. In documents that come with the component's pack (an application's own screens), the component acts within what the configuration grants: whoever gave the pack its level trusted those documents with it. In any other document, the rule above applies.
- **Reading for others:** a processor that renders for people other than those whose access its components use (a site built with its operator's credentials and published) MUST give `host`, and render trusted components, only in documents it trusts, such as the site's own pages and not a contributor's change. Rendering for the reader with the reader's own access needs no such rule: the reader sees only what they may see.
- A component in a strict sandbox gets only the contract and no network (rule 2), so private data passed to it as params has no way out.
- Without rule 2, a component that is passed private data and allowed to reach its own origin "for the weather" can send the data with the weather request; a reader can't tell the two apart. With it, private data has no way out of the sandbox.
- *Informative:* in a browser, a cross-origin iframe with `sandbox="allow-scripts"` and a content security policy that allows only the processor's runtimes and libraries and the pack's own files; on a server, an isolated JavaScript runtime with no I/O. Such a policy may allow compiling WebAssembly (`'wasm-unsafe-eval'`): WebAssembly has no I/O of its own and reaches only what the frame's scripts reach. Such a policy allows inline styles (`'unsafe-inline'` in `style-src`), as section 7.4 requires: CSS reaches outside its frame only by requests, which a strict sandbox's policy refuses, and a permissive one's allows only to its pack's origins.

**Privacy.** A fetch made while a reader views a document tells the origin the reader's address, the time, and any input values in the URL, as an image in any Markdown does. A document rendered once at build time reveals no reader. For fetches at view time:

- The reader decides which origins a document may reach, the first time each is needed (section 8.6), unless the host configured them or allows every origin (above); the document's author cannot.
- A document's images with a remote URL, in Markdown or raw HTML, are such fetches, in every way a processor shows them: the processor MUST ask the reader about the image's origin as it asks about data, and one answer per origin covers both. Until the reader allows the origin, the image shows its alt text, with a way for the reader to allow the origin. Images with a relative URL (the document's own files, a pack's), images of a scheme the host names as its own, and images from origins the host configured need no question, nor does any image when the host allows every origin.
- A `file` param with a remote destination (section 7.3) is such a fetch too, and so is learning a `read: false` file's details, and so is a `url` param given to a trusted component: the processor asks about its origin as about an image's, with the same answer, and needs no question in the same cases. A `url` param given to a strict or permissive component is no fetch: the component reaches only the origins its host gives it, and a page opens in its box only at an origin the configuration gives a permissive pack, or on the reader's confirmation for a strict one (section 7.4, *The sandbox*).
- Processors MUST NOT send cookies or other credentials with document fetches, except those the host configured for that origin, and SHOULD send no `Referer`.
- Processors SHOULD share cached copies between readers when the URL is the same, so a cache hit tells the origin nothing.
- Packs are fetched by the processor, not the reader's browser (section 6.4), unless the processor's configuration lets the browser fetch them from the registries it names. A registry the browser fetches from learns the reader's address, the time, and the names and versions of the packs the document imports; never the document, what it shows or its inputs. Such fetches send no credentials, and the processor SHOULD tell its readers.

## 16. Example

Release notes as an author would write them. The sections above show each construct on its own. A complete example that uses every construct, with its data files, is in [`spec/examples/complete/`](examples/complete/release.comp.md).

````md
---
md:
  version: 1
  import:
    - from: "@myorg/ui@1"
      names: [card, badge]
    - from: ./chart.jsx
      names: [chart]
title: Release notes
version: "1.4"
changes:
  - {text: "New wgpu renderer", pr: 412, breaking: false}
  - {text: "Config format 2", pr: 398, breaking: true}
---

# {{md.doc.title}} :badge[beta]{tone=info}

RayPlay {{md.doc.version}} ships a new renderer.

```compmd component=callout {padding=m border-radius=m border=subtle background=subtle class=("callout-" + kind)}
params:
  kind: tip | warning = tip
slots: [default]
---
{{md.slot}}
```

::: grid {gap=l}
::: + md:grid-template-columns="2fr 1fr"

::: card {title="Setup" icon=rocket}
Install with `cargo install rayplay`, then run `rayplay init`.

:: #footer
Takes about 2 minutes.
::: /card

:: chart[Weekly installs: up 18% since 1.3] {src=installs.csv type=bar}

::: /grid

## What changed

::: each {in=(md.doc.changes) as=c join=list}
- {{c.text}} ([#{{c.pr}}](https://github.com/acme/rayplay/pull/{{c.pr}}))
::: /each

::: if {when=(md.doc.changes.exists(c, c.breaking))}
::: callout {kind=warning}
The 1.3 config format is no longer read. Run `rayplay migrate` first.
::: /callout
::: /if
````

In a plain renderer, this shows the title and badge text, the release sentence, the definition as a code block, the card, chart and callout text in order with one literal component line around each, and the change list's template once (section 14).

## 17. Open issues

- [x] **Frontmatter (decided, section 2):** one `md` key holds everything CompMD reads (`version`, `import`, `export`, `data`, `inputs`, `lang`, `tz`), and every other key is the author's (`md.doc`); a `.comp.md` file without the key is version 1; host metadata is equivalent to frontmatter, without merging; YAML 1.2 core without tags, anchors or duplicate keys; minor versions only add. Replaces the earlier `flavor: compmd/1` marker, which mixed CompMD's keys with the author's.
- [x] **Names (decided, sections 3.1, 6.3):** local names shadow `@compmd/core` (W112) except the keywords `if`, `each`, `value` and `box`; a wildcard and core providing the same name is ambiguous when used (F023); kebab-case by convention, `_` allowed; slot content resolves in the caller's document; processors MAY provide ambient packs.
- [x] **Markdown output (decided):** none in version 1. A CompMD document stays readable in other Markdown renderers (section 14); processors don't define a plain-Markdown rendering of it.
- [x] **Live documents (decided, section 8.5):** rendering is a function of the document, its imports, its data and the render context; processors choose when to render again.
- [x] **Inputs (decided, section 8.7):** typed document inputs with defaults, input components bound to them, one direction from inputs to output.
- [x] **Diagnostics and recovery (decided, sections 4.5, 10):** a recovery rule for every code, from four principles; container fallbacks keep named slots; errors in imported definitions point at the definition, with the invocation chain; a JSON form that maps onto LSP.
- [x] **Alternate spellings (deferred past version 1):** an HTML-comment spelling of the same tree would be a second grammar for every construct, against the precision goal; a mapping to Pandoc divs is a conversion a tool can make from the document tree, not part of the format.
- [x] **Grammar precision (decided, sections 3, 7.3, 8.1):** value kinds by first character; CompMD containers nest with CommonMark containers; `{{ }}` lexed like code spans, never producing a URL scheme; `-` in param names written `_` in expressions; signatures and inputs as YAML with short and long declarations; data keys renamed in `schema`.
- [x] **Base syntax (decided, section 2.3):** CommonMark, GFM as GitHub renders it (with footnotes), alerts and math in compmd/1; wiki links opt-in through `md.syntax`; diagrams are code blocks; processors add no syntax; raw HTML parsed as CommonMark says and rendered safely.
- [x] **Processing, tree and conformance (decided, sections 11–13):** five stages with parsing independent of imports and data; an mdast-based tree; an expanded tree that is a renderer's whole input (input-bound params carry their value and input, the root lists the inputs); every block component is one box, a `compmd` component's styled by params on its definition fence and overridden by the caller's as a later CSS cascade layer, with `display=contents` for a component without one; parser and processor classes with optional features; conformance tested on trees, layout meaning defined by CSS.
- [x] **The `md.` namespace (decided, section 8.1):** every variable and function CompMD provides is under `md.`; there is no `$` sigil.
- [x] **Expressions (decided, sections 8.1, 8.2, 8.5):** numbers are CEL `double`s, with mixed `int` and `double` arithmetic and CEL's integer division kept; a `date` is an ISO date string, times are CEL timestamps, with `md.addDays`, `md.daysBetween`, `md.startOf` and `md.dateOf`; an exact function list (CEL standard, the strings extension, CompMD's formatting, date and list functions; `matches` and `captures` with RE2 patterns written as literals); locale data from an unpinned recent CLDR, `md.plural` with CLDR categories; how `{{ }}` writes values that aren't strings, a map with a `name` as its name; a 100,000-node expansion every processor renders (F034 beyond).
- [x] **Host-language components (decided, sections 7, 7.4, 7.6):** one host contract (params, slots as lists of items rendered up front, `update` and `destroy`, an outer box the processor owns), bindings for React and Svelte 5 in version 1, `runtime=<framework>@<major>` after the source language; a component changes an input only through a param of type `input<…>`; a signature fence in a processor's pack marks a component the processor implements (no `native` language).
- [x] **Code renderers (decided, sections 2.3, 6.3, 7.3, 7.7, 12.3):** a leaf whose signature `renders` a language, or names of one, renders the code blocks of that language, the block's text its `code` param; one component for both forms, so the host contract is unchanged; params on the info string, read only for rendered blocks; `alt` as the text alternative; resolution by language, F023 for two renderers at one level; the code block is the fallback; no inline form; `component=` only on definition languages.
- [x] **Template slots (decided, section 7.5):** a slot rendered once per element of an array param, binding a name the author picks (a `name` param); host components get `{value, items}` instances; one level; no `expression` type. `each` is declared the same way.
- [x] **General events (deferred past version 1):** components emitting events that documents route to inputs or hosts. Inputs bound through `input<…>` params cover version 1's interactive documents; events can be added in a minor version without changing them.
- [x] **Vue binding (deferred past version 1):** a later minor version adds it; nothing in the host contract blocks it.
- [x] **Control flow (decided, section 8.3):** `if` and `each` are ordinary `@compmd/core` containers, with `else`, `before` and `empty` slots and join modes.
- [x] **Signatures for host components (decided, section 7.1):** exported host-language components need a signature fence (F029); local ones MAY derive theirs from the component (W105 for what can't be typed).
- [x] **What hosts give their own components (decided, sections 7.4, 15):** a processor MAY give components from permissive packs more than the contract, in `host`; such components, and trusted ones, act outside the document only on the reader's action, and a processor rendering for others gives `host`, and renders trusted components, only in documents it trusts.
- [x] **Sandbox (decided, section 15):** requirements, not a mechanism: a component sees only its contract, has no network (data comes only through data imports), no session, no navigation, and can be stopped; one sandbox per document.
- [x] **Trust levels (decided, sections 6.3, 7.1, 15):** three, set per pack by the processor's configuration: a strict sandbox (the default), a permissive sandbox (the network to listed origins, and `host`), and trusted (the host's own code, built with the application, outside a sandbox, its inputs untrusted). A signature fence alone in an ambient pack declares a component the host implements; an ambient pack's name never resolves to a registry package.
- [x] **Layout (decided, section 9):** params named after the CSS property they set; `box`, `stack`, `row` (wrapping), `grid` (cards by `min`, or exact with `grid-area`) and positioned layout: any block placed in its box with `inset-*` (no canvas component, no `z-index`); spacing as tokens or lengths; size, padding, order, self-alignment, `aspect-ratio`, `scroll`, `fill`, `sticky`, `show` and `hide` on any component; logical directions only; breakpoint prefixes `sm:`, `md:`, `lg:` at fixed 480, 768 and 1024 px, from that width up, following the block's container; a closed vocabulary, each param meaning its CSS property, which other outputs follow as far as they can.
- [x] **Visual styling (decided, sections 9.2, 9.4):** `background`, `border` and `border-radius` on any component take a token (`subtle`, `strong`, `accent`; `s` to `full`) or a CSS value, plus `class` and `id`. The tokens are custom properties with defaults built from the text color, so a document looks right in light and dark mode without a stylesheet.
- [x] **Accessibility and direction (decided, sections 2.1, 5.1, 7.2, 7.4, 9.2):** output order is source order whatever the layout; hidden blocks are hidden from assistive technology; host components get their fallback as text alternative; headings in `compmd` definitions are relative unless the signature says `headings: absolute`; `md.dir` derived from `lang`; `lang` and `dir` on any component.
- [x] **Markdown in data (deferred past version 1):** data values are text, never Markdown (section 8.1), so data from a remote source can't add links, images or HTML to a document. A `markdown` schema type, with rules for inline content and link schemes, can come in a minor version.
- [x] **Smaller points (decided, sections 2, 3.3, 5.1, 5.2, 8.4):** continuation lines are the only multi-line params; no param defaults inherited by a subtree; named closers only, no bare `::: /`; no Quarto-style layout arrays; a formatter changes whitespace and blank lines only; `class` and `.name` add up; the `variant=compmd` media type is registered when version 1 is published; `value`'s `of` is a string.
- [x] **Packages (decided, sections 6.1, 6.4, 15):** `@scope/pack` is an npm package, its document named by `package.json`'s `compmd` field; version ranges, with an optional `integrity` hash on exact versions (F035); packs pin their own imports; no lock file in the spec; `@compmd/*` is reserved and never fetched. A document may import any pack by default, in the strict sandbox, one per document for packs the configuration doesn't list; a processor may allow only listed packs, deny packs as its own policy, and cap their size (F026); it gets packs itself, never the reader's browser; a pack's built module is loaded from its checked files.
- [x] **Origins (decided, sections 12.3, 13.1):** an optional `origin` on every expanded node, the range of this document that made it with its occurrence among siblings of the same range; a definition's body maps to its invocation. Keys for matching nodes across edits are the editor's, not part of the format, since they depend on the text before the edit as well as after it, and stage 4b is a function of the document (section 8.5).
- [x] **Record keys (deferred past version 1):** `each` iterations and template slot instances are told apart by their index, not by their record, so an editor keeps a component's state with its place in the list: with a counter per item in `[Apples, Pears]`, adding `Kiwis` at the front gives Kiwis the clicks Apples had. A `key` naming each record (an expression on `each`, a param named by a template slot's signature) would let state follow its record; a minor version can add it, without changing what a document without one does.
- [x] **Data imports (decided, sections 8.6, 15):** data from files (YAML, JSON, CSV per RFC 4180 with a `delimiter`), packs, `https://` URLs and `host:` sources, the one extension point for hosts, which add no variables; relative paths resolve against the file they're written in, never above its root; a reader decides the origins a document reaches when it is viewed, asked the first time; fetches carry no credentials. Decimal commas are not read as numbers.
