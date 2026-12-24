<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/comp-markdown/compmd/main/branding/compmd-dark.svg">
  <img src="https://raw.githubusercontent.com/comp-markdown/compmd/main/branding/compmd-light.svg" alt="CompMD" width="200">
</picture>

# @compmd/processor

The [CompMD](https://compmd.dev/) [processor](https://github.com/comp-markdown/compmd/blob/main/crates/processor/README.md) as WebAssembly, for the browser: one call takes a document with everything it needs and gives its parse tree, its expanded tree and its diagnostics, typed. The expanded tree is what [`@compmd/render`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/render/README.md) draws.

**Website:** [compmd.dev](https://compmd.dev/), with the spec and a playground to try CompMD in.

```sh
npm install @compmd/processor @compmd/render
```

It implements version **1.2** of the [CompMD specification](https://compmd.dev/spec/) (`SPEC_VERSION`), as the crate [`compmd`](https://crates.io/crates/compmd) does; the spec is versioned on its own. It shares its version with the other `@compmd/` packages ([how releases work](https://github.com/comp-markdown/compmd/blob/main/docs/releases.md)).

**Versions:**
- **1.1.0:** the spec's version 1.1, which `SPEC_VERSION` names; nothing else changed.
- **1.2.0:** a param's diagnostic marks the whole param, not its first character; a GFM alert's marker (`[!NOTE]`) in a Markdown file isn't reported as a broken link; completion offers no component name after `::: ` until a letter is typed.
- **1.2.1:** nothing changed; released with `compmd-lsp` 1.2.1, whose Windows binaries start without the Visual C++ runtime.
- **1.3.0:** the processor's 1.3.0: the spec's version 1.2, which `SPEC_VERSION` names, with writable file params (`write: true`, spec §7.3), F009 and W127 for those that can't be, and the tree's `write: true` mark. Also, a GFM alert in a file with CRLF line endings is read as an alert, where 1.2.1 read its marker as text (and, in a Markdown file, reported it as a broken link).
- **1.4.0:** nothing changed; released with `@compmd/render` 1.4.0, whose box keeps its toolbar above a drawing's own layers, and `@compmd/registry` 1.4.0, whose listed packs' demos bring their files that aren't text.
- **1.5.0:** nothing changed; released with `@compmd/render` 1.5.0, whose zoomed box no longer stops a wheel's scroll short in WebKit, and `compmd-lsp` 1.5.0, which asks nothing about npm.
- **1.6.0:** W106 marks the braces it is about, `{{`, where its range was only the place they start.
- **1.0.0:** the spec's version 1.0, which `SPEC_VERSION` names. A pack's `compmd.spec` is checked when it resolves (spec §6.4): a pack written for a later minor version is W110 on its import and loads, one for another major version doesn't load (F026), and a library pack of another major version is W121. From 1.0.0, a 1.x release only adds to what *Stable surface* names ([what 1.0 promises](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)).
- **0.20.0:** the spec's draft `1.0-draft.33`, which `SPEC_VERSION` names: its changes are to the host contract (a permissive pack's `network`, a file's details without a size), so the processor's tree is unchanged.
- **0.19.0:** the spec's draft `1.0-draft.31`, which `SPEC_VERSION` names: its changes are to the host contract (`frame`, `expand`, `open`'s `how`), so the processor's tree is unchanged.
- **0.18.0:** the spec's draft `1.0-draft.30` ([its changelog](https://github.com/comp-markdown/compmd/blob/main/spec/CHANGELOG.md), drafts 29 and 30), which `SPEC_VERSION` names, as the crate's 0.18.0 implements it: `file` and `url` params, each resolved as a destination and marked in the expanded tree (a param's `destination`, `pack`, `accept` and `read`), W134 for a relative `file` naming none of the given files; a rendered code block's `alt` placed by `md.fallback`; `value()` on an optional keeps its value's type.
- **0.17.0:** the spec's draft `1.0-draft.28` ([its changelog](https://github.com/comp-markdown/compmd/blob/main/spec/CHANGELOG.md), draft 28), which `SPEC_VERSION` names, as the crate's 0.17.0 implements it: functions in expressions (CEL's common extensions, `md.encodeUriComponent`, functions a document defines, imports and exports), controls on a box (`controls` and `zoom`), a `json` declaration type, a signature's `parent`, `category` and `keywords`, and a host's object fields of any type of the profile. The parse tree's `FunctionDefinition` (with `FunctionHeader`, `FunctionDeclaration` and `FunctionType`). A hint on a called function gives where its fence is (`HintSubject`'s `definition`, a `DefinitionSite`, new), an `ExpressionFunction`'s `kind` may be `defined`, and a `Completion` the `function` it calls. Breaking, for documents: `md.sort`, `md.sortBy`, `md.reverse`, `md.slice`, `md.unique`, `md.min` and `md.max` are gone, F024 with their CEL form as the fix. Breaking, for TypeScript code: `ParseNode` has `FunctionDefinition`, `ExpressionFunction`'s `kind` has `defined`, and types are named for what their data is: `Processed` is `ProcessOutput`, `Needed` `MissingResources`, `Pending` `PendingResources`, `Fetched` `RemoteResponse`, `Evaluated` `EvaluationResult`.
- **0.16.0:** the spec's draft `1.0-draft.27` ([its changelog](https://github.com/comp-markdown/compmd/blob/main/spec/CHANGELOG.md), draft 27), which `SPEC_VERSION` names. A hint on an operator or a literal in an expression: `HintSubject`'s `syntax`, an `ExpressionSyntax` (new), how it is written, what it does for which types, and an example with its result, from the processor's catalog; completion at a path's first step offers the literals. Breaking, for TypeScript code that switches on every `HintSubject`'s `kind`: it has `syntax`.
- **0.15.0:** the spec's draft `1.0-draft.26` ([its changelog](https://github.com/comp-markdown/compmd/blob/main/spec/CHANGELOG.md), drafts 25 and 26), which `SPEC_VERSION` names. Licensed under the Apache License 2.0, as every version from this one; earlier versions stay MIT. A host's objects (spec §8.6, new; *A host's objects*, above): the request's `types` and `sources` declare them, so the document is checked with them, and `ProcessOptions.objectField` gives their fields, for `process`, `OpenDocument` and `OpenDocumentJson`; declarations the processing refuses throw. A `PureExpression`'s variable may be one of them (`PureObjects`). W128 (new) for values that don't fit their field. Map and list literals take CEL's optional entries, and `{{…}}` and `:value` show an optional's value or nothing. `@compmd/basics`, the components a sandbox ships (`foldable`, `steps`, `tabs` and `tab`), built into the processor and served when `Request.ambient` lists it, its components ones the host implements, trusted; importing it, or any `@compmd/` pack but `@compmd/core`, when the host doesn't list it is F026. A component the host implements gets the defaults of the params its use doesn't give. A pure expression's timestamp getter may name an IANA zone (`t.getHours("Europe/Istanbul")`), read from the module's own copy of the tzdb, whose release `tzdbVersion()` gives and a render reads as `md.tzdb` (new); a name it lacks is F024 when evaluated. The module is about 230 KB larger for it. Each formatting function takes a locale as its last argument and is pure then, so a `PureExpression` may call it (`md.number(value, 1, "de-DE")`), as it may `md.parseNumber(text, locale)` and `md.parseDate(text, locale)` (new); a locale that isn't a BCP 47 tag is F024 when a literal is checked. The checker types `optional.none()` from the other branch of its conditional or a list's other elements. Breaking, for documents: an expression whose branch gives an optional of the wrong type beside `optional.none()` is F024 when checked, where it failed only when it ran.
- **0.14.0:** the spec's draft `1.0-draft.24` ([its changelog](https://github.com/comp-markdown/compmd/blob/main/spec/CHANGELOG.md), drafts 23 and 24), which `SPEC_VERSION` names: a component's documentation in its signature, `doc` on the signature, a long-form param and a slot, and `examples`, each processed as an example with the document that holds the signature, its diagnostics the document's; W127 (new) for one of the wrong type. The built-ins document themselves. The parse tree's `Signature` has `doc` and `examples`, and a documented slot is `{name, doc}`. For a tool, `Request.definitionExamples`, each example of the document's own definitions an example node where the definition is written (`render: "both"`), and `Request.componentExamples`, the examples of each component the document uses that another document defines, on the expanded root (`componentExamples`, `ComponentExample`); an open document that lists them is expanded whole at each edit. A component's completion item and signature help carry its `doc`. Breaking, for TypeScript: a `Signature`'s slot object may have `doc` and no `each` or `as`.
- **0.13.0:** the release's version, on the same spec draft, `1.0-draft.22`; nothing else changed.
- **0.12.0:** the spec's draft `1.0-draft.22` ([its changelog](https://github.com/comp-markdown/compmd/blob/main/spec/CHANGELOG.md), drafts 21 and 22), which `SPEC_VERSION` names: expressions take optional values, `matches` and `captures` with RE2 patterns, `md.parseNumber` and `format`, and each evaluation is bounded, F024 at the expression's first column one past it; a name two ambient packs give is F023 where it is used, naming both packs, and a local definition or an explicit import resolves it; every heading of the expanded tree has its `anchor`, by GitHub's rule, an example's in its own root; a pack's `compmd` field may be an object, naming its document by `document`. Component analysis (W104): `process` and `OpenDocument` take a `componentReader` (`ProcessOptions`), and `@compmd/processor/components` gives one, `readProps`, in a module of its own, which reads a JSX, TSX or Svelte 5 component's props from its source. An open document's `pathReferences` and `renameKey`: every read of a metadata path, and the edits that rename its key. `functions()`, the functions an expression can call, each with its signatures, description and examples (`ExpressionFunction`). `Request.plainMarkdown` opens a `.md` file, CompMD only when its frontmatter has an `md` key. A hint for a fenced code block's language (`kind: "language"`), with the code renderer it selects. `PureExpression`, a host's own expression (a value type's `read`, `show` and `check`), compiled once against its variables' types and evaluated for each value, with nothing of a render (spec §8.2). Breaking, for documents: as the crate's (a use of a name two ambient packs give now renders its fallback, with F023, until the document imports the name; an expression past the evaluation's bound is F024 at its first column). Breaking, for TypeScript: a `function` hint has `function`, an `ExpressionFunction`, in place of `hint`, and `FunctionHint` is gone; `HintSubject` has the `language` kind.
- **0.11.0:** the spec's draft `1.0-draft.20` ([its changelog](https://github.com/comp-markdown/compmd/blob/main/spec/CHANGELOG.md), drafts 19 and 20), which `SPEC_VERSION` names: a release whose `package.json` isn't the pack and version its import names is F026; an expansion does up to 1,000,000 iterations of `each` and template slots and invocations, then stops with F034; blocks and invocations nest up to 100 deep, F038 (new) beyond; W109 for an interpolation anywhere before a URL's scheme ends; `hostComponents` lists the components the host implements (a signature fence alone in an ambient pack, §7.1), with their pack's trust and no `language` or code, and every host component names its `pack`. `Request.path` is a `/`-separated path in the document's root; an unplaced document has F026 for each relative path it writes. An open document moves only its nodes' origins, so data with an `origin` key no longer breaks the edits after it. Bounded work on hostile input, as the crate's; a data `from: @scope/pack/file` reads only a pack the document imports; diagnostics of a document with CR line endings have their right lines. Breaking, for documents: as the crate's (one past the work limit or nested deeper than 100 stops; a URL whose scheme an interpolation finishes renders its text; F026 for a pack file read through a pack the document doesn't import, and for a release that isn't the pack it was imported as). Breaking, for TypeScript: `HostComponent.language` may be absent, for a component the host implements.
- **0.10.0:** the spec's draft `1.0-draft.18` ([its changelog](https://github.com/comp-markdown/compmd/blob/main/spec/CHANGELOG.md)), which `SPEC_VERSION` names: ten common params for a box's type (`font-size`, `font-weight`, `font-family`, `color`, `text-align` and the others), with W126 for a `color` and a `background` that contrast below 4.5:1; fonts of a document's own, `md.fonts`, and `fonts` in a pack's exports and imports, which the expanded root lists in `fonts`, and an open document's splices too; gradients in `background`, with logical directions and angles; `grid-auto-rows`; `object-fit` and `object-position` for a component's drawing, and an image box, a `box` around one image, which they crop (W125 on any other box); a signature fence's param list as its box's defaults (the parse tree's `componentSignature` has `params`); `stretch-link` (W124), `shadow`, `rotate` and `border`'s logical sides; in a definition's body, `md.fallback`, `md.slots.<name>`, interpolation in an image's alt (`altParts`), and a destination from the caller resolved against the caller; an inline invocation of a `compmd` component as one box; a pack's links and images by their place with `pack: true`, which a renderer maps; the expanded root's `lang` and `dir`; W119 only for a box whose blocks are all placed. After an edit between a component's definition and its signature fence, the fence's params move with it, so an open document gives what a new one does. Breaking, for documents: a signature that declares a common param (the type params, `object-fit`, `object-position`, `stretch-link`, `shadow`, `rotate` and `border`'s sides among them), `lang` or `dir` is F013, the param dropped; a box around one image with `object-fit` or `object-position` now fits its image, and any other box with them that isn't a component's has W125; an inline definition fenced with params now applies them.
- **0.9.0:** the spec's draft `1.0-draft.17`, which `SPEC_VERSION` names: a host may allow every origin for documents it publishes itself, `allowedOrigins: "any"` (§8.6, §15). `hostComponents` lists only the components a document uses (invokes or draws a code block with, in any branch, through its `compmd` definitions), no longer every one an ambient pack gives, so a host builds and loads no more than the document needs.
- **0.8.0:** the spec's draft `1.0-draft.16` ([its changelog](https://github.com/comp-markdown/compmd/blob/main/spec/CHANGELOG.md), drafts 13 to 16), which `SPEC_VERSION` names: TOML frontmatter between `+++` lines; printing, a signature's `print: fallback` (W122 for any other value), given as a component's `print`; examples, ` ```compmd ` blocks with `render=output` or `both`, processed as documents of their own (W123), with `exampleInputs` for what a reader set in one and each example's components by its `example`; `render=source|output|both` on a block a code renderer draws; the drafts' changes that are the renderer's and the sandbox's (a host's own URL schemes, remote images asked about) are in their notes. Breaking, for documents only: an unquoted short-form default followed by text is F011, a `+++` block at the start is the frontmatter, and a signature that declares `class` or `id`, or a code renderer's that declares `alt` or `render`, is F013.
- **0.7.1:** the same as 0.7.0; its homepage and links name the website's new address, [compmd.dev](https://compmd.dev/).
- **0.7.0:** the spec's draft as of 2026-11-12 ([its changelog](https://github.com/comp-markdown/compmd/blob/main/spec/CHANGELOG.md)): a pack a host installed or keeps is a registry pack all the same, and a pack's source may be compiled ahead; a pack's source component in `hostComponents` names its `place`, by which a host gives the module it compiled ahead. Released with CompMD's hosting: `@compmd/vite`'s bundle, the sandbox on it, and `tauri-plugin-compmd` as the Tauri adapter.
- **0.6.0:** the same processor as 0.5.0, whose `hostComponents` are now the crate's own serialization, with the same JSON. Released with `@compmd/sandbox`'s frames on a host's own scheme and the first version of `tauri-plugin-compmd`.
- **0.5.0:** the same processor as 0.4.0; the spec's draft gains `busy` in the host contract (§7.4), which is the renderer's. Released with `@compmd/render`'s line map and `@compmd/sandbox`'s `settled`.
- **0.4.0:** the spec's draft as of 2026-11-03 ([its changelog](https://github.com/comp-markdown/compmd/blob/main/spec/CHANGELOG.md)): `pending` packs and data, whose uses render as `componentPending` with no F026; strict and lenient `mode`, with `failed`; `cacheKeys`, for a document and an open one; `sources` gives the URLs of origins not allowed (`disallowed`); an open document's `evaluate`, an expression's value in the document's scope or its F024; slots named with `-`; `host` for trusted components; and the diagnostics 0.3.0 missed (undeclared slots, `grid-area` names, W105, W113 for `host:` sources, F010 for an input without a default).
- **0.3.0:** the same processor as 0.2.2, released with `@compmd/sandbox`'s observer and the first version of `@compmd/devtools`.
- **0.2.2:** the same as 0.2.1; the first version the release workflow stages and the author approves.
- **0.2.1:** the same processor as 0.2.0, released with `@compmd/sandbox`'s fix for frames the browser doesn't render.
- **0.2.0:** the spec's draft as of 2026-11-02 ([its changelog](https://github.com/comp-markdown/compmd/blob/main/spec/CHANGELOG.md)): among the changes, code renderers, packs from a registry (`sources`, a pack's `peerDependencies` and library packs), and what component code may import (W121). Released with the first versions of `@compmd/sandbox`, `@compmd/registry`, `@compmd/vite`, `@compmd/pack` and `@compmd/create-pack`.
- **0.1.1:** the same as 0.1.0; the first version the release workflow publishes.
- **0.1.0:** the first version.

```ts
import { init, process, sources } from "@compmd/processor";

await init(); // loads the module, once

const request = {
  path: "notes.comp.md",
  files: { "notes.comp.md": text, "team.yaml": team },
  now: new Date().toISOString(),
  tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
  origins: true,
};
const { remote, host, packs, disallowed } = sources(request); // the URLs, host: sources and packs to get first, if any; and the URLs of origins not allowed
const { parse, expanded, diagnostics, failed, cacheKeys } = process(request);
```

- **`mode`**, in the request, is `lenient` (the default) or `strict` (spec §10.1). Both report the same diagnostics and make the same trees; `failed` is true when strict mode failed on an `F` diagnostic, for CI and publishing.
- **`pending`**, in the request, names what the host is still getting (spec §6.4, §8.6): `{packs, remote, host}`. A pending pack's uses render their fallbacks as `componentPending` nodes, which `@compmd/render` shows as loading, and pending data is its `fallback` or `null`; neither is F026. The result's `pending` is what the render treated as pending, for a host's "loading 1 pack". Once the host gives up on a source, it leaves it out, and the source is F026 as before. An open document takes `pending` the same way, its data's in `reload({remote, host, pending})`, and gives `pending()`.
- **`cacheKeys`** gives each of the document's data imports with its final URL or path, the inputs filled in (`{as: "sales", key: "https://api.example.com/sales?region=eu"}`): a host that keeps fetched copies keys them by it (spec §8.6), so a copy is reused only for the same values.

`sources` lists the packs the document, and the packs the request holds, import that `packs` has no matching release of, each once with its range as written and its pinned `integrity` (`{pack: "@kit/mermaid", range: "1"}`), for a host that gets packs from a registry: it fetches them, adds them to `packs`, and asks again, until none is missing. Packs the `policy` refuses aren't listed. The processor itself fetches nothing. [`@compmd/registry`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/registry/README.md) does this loop. `newestMatching(range, versions)` picks a version for a range as the processor does, and a release a host found broken (its tarball doesn't match its integrity) is given with `broken: "<why>"`, which makes an import of it F035.

A request holds the files of the document's root folder by path, the registry's packs with their files, the ambient packs, the host's `policy` for packs (those it lists with their trust, whether a document may import others, those it denies or left out; spec §6.4, §15), the origins remote data may come from, remote data fetched beforehand by URL (`{text, contentType}`), host data by source, the render time (RFC 3339), the time zone, the inputs' values, whether expanded nodes carry origins, and the mode. `process` throws when the request isn't valid or its document isn't one of its files; everything wrong with the document itself is a diagnostic.

An editor keeps the document open instead, and sends each edit ([incremental processing](https://github.com/comp-markdown/compmd/blob/main/crates/processor/docs/incremental.md)):

```ts
import { init, OpenDocument } from "@compmd/processor";
import { createPage } from "@compmd/render";

await init();
const document = new OpenDocument({ ...request, files: { ...request.files, "notes.comp.md": textarea.value } });
const page = createPage(preview);
page.render(document.expanded);

// On each input: the range the selection had before it, and what was typed or pasted.
const { splice } = document.edit(start, end, inserted);
page.splice([splice], { text: textarea.value });

// Only a host that fetches ahead: after an edit to the frontmatter, what it hasn't fetched yet.
const { remote, host } = document.sources();
document.reload({ remote: await fetchAll(remote), host: hostData(host) });
```

- **Positions are the editor's**, in UTF-16 units, as a JavaScript string counts them (`selectionStart`, CodeMirror's `from` and `to`). The module turns them into the code points the processor counts. Give it the editor's text (`textarea.value`, `state.doc.toString()`), so both count the same text.
- **Each change gives a splice**, `{splice, diagnostics, components}`. In the splice, the top-level nodes `from..to` became `nodes`, and the nodes after them moved by `lines` and `offset`; it has the root's `inputs`, and for an edit the `edit` in code points, which a renderer's keys follow. `components` are the host-language components the tree can name, with their code, for a renderer that runs them; they come after opening, and after a change only when they changed. `OpenDocument.components` keeps the latest.
- **`OpenDocument` keeps the tree:** it applies each splice, moving the origins of the nodes after it, so `expanded` is always the whole tree. Only its top-level array is new after a change; the nodes in it are updated in place.
- **`OpenDocumentJson` keeps none:** it gives each change's inputs apart, and each splice as the module's JSON text, for a host that passes it on to where it renders without reading it, such as an editor's worker to the page's frame (`frame.splice` in `@compmd/render/frame`). Posted text is copied in one piece, and the renderer parses it once.
- For an edit inside one block, neither the processing nor the splice grows with the document. Moving the origins after the edit does: it is a pass over those nodes.
- **`hintAt(offset)`** gives what is at a UTF-16 position of the text as the last change left it ([positional hints](https://github.com/comp-markdown/compmd/blob/main/crates/processor/docs/positional-hints.md)): `{range, subject, completions, diagnostics}`, or `undefined` in plain prose. Its `range` is in lines and code point columns, as a diagnostic's `fix` is, and a completion replaces it.
- **`evaluate(expression)`** evaluates a CEL expression of the profile (spec §8.2) in the scope the document's body sees at its top level, as the last change left it: `md.doc`, `md.data`, `md.input` with the inputs' values, the `md.` functions at the render's time. It is checked against the document's types, evaluated within the same work budget, and changes nothing: for a developer's console. It gives `{value}`, as JSON, or `{error}`, F024 with its message and its line and column in `expression`.
- **`pathReferences(path)`** gives every place the text as the last change left it reads a metadata path (`md.doc.due_date`), in UTF-16 positions: `{reads, unrewritable}`, each read where the key's name is written, by dot, in `has(…)` or by a string literal index, and an index computed when it runs as `unrewritable`. **`renameKey(path, key)`** gives the edits that rename its key, `{edits: [{start, end, text}], unrewritable}`, each over the key's name only; the frontmatter's own key is the host's to rename. Both throw for a path that isn't `md` and two names or more, and `renameKey` for a key an expression can't select by dot.
- **`cacheKeys()`** gives each data import's cache key for the text and inputs as they are now, as `process` gives `cacheKeys`; it is computed when asked, not with each change.
- `free()` releases the module's memory for the document.
- **`frontmatterOf(request)`** gives what a document's frontmatter gives its render: its own fields, its settings, each data import with what was loaded, and its inputs.
- **`componentsOf(request)`** gives the components a document can name, grouped by the file that defines them, each with its kind, its signature, where the document uses it and, for its own, where it defines it; and the names it uses that stand for none.
- **`plainHtml(text)`** gives what a plain CommonMark and GFM renderer shows of a document (spec §14), as HTML, for a view of how it degrades.
- **`functions()`** gives the functions an expression can call (spec §8.2): the `md.` functions, CEL's functions and methods, and the macros, each with its signatures (params named and typed), a description and examples with their results, for an editor's completion and hover.

A render's time zone offsets come from the page's `Intl`. The module carries its own copy of the tzdb for pure expressions only (spec §8.2), whose release `tzdbVersion()` gives, such as `"2026f"`; it adds about 230 KB. Formatting has all of ICU4X's locales.

## A host's objects

A host whose records link to each other (a book's author, a task's parent) gives `host:` sources as objects (spec §8.6). The request declares its object types in `types` and names each such source's type in `sources`, so the document is checked with them: a field the type lacks, or `==` with anything but an object of its type, is F024 where it is written. The source's data is `{"$object": "Book", "id": "book-17"}`, a list of them, or `{"$object": "Book"}` for a source with no record. The host gives `objectField(type, id, field)` beside the request, which the processor calls the first time an expression reads a field, once per processing: it returns the field's value, `undefined` when the record has none, and throws when it can't read it, which is F024 with its message where the field is read.

```ts
const request = {
  path: "reading.comp.md", files, now,
  host: { "current-book": { $object: "Book", id: "book-17" } },
  types: [
    { id: "Book", label: "Book", fields: [{ id: "title", label: "Title", type: "string" }, { id: "author", label: "Author", type: "Author" }] },
    { id: "Author", label: "Author", fields: [{ id: "name", label: "Name", type: "string" }] },
  ],
  sources: { "current-book": "Book" },
};
const objectField = (type, id, field) => library.read(type, id, field); // a value, undefined, or a throw
const { expanded, diagnostics } = process(request, { objectField });
const document = new OpenDocument(request, { objectField }); // read again at each edit and reload
```

Declarations the processing refuses (a field naming no declared type, a source's type that isn't an object type) throw. A value that doesn't fit its field reads as unset, with one W128 for each type and field. A source named no type is checked as `dyn`: its field errors are found when it is evaluated, and `==` with a non-object is `false`.

## Pure expressions

A host with value types of its own (a duration typed as `1h 30m`, a distance as `7.5 mi`) describes each with expressions: one that reads the typed text, one that shows a value, one that checks it. **`PureExpression`** compiles such an expression once against its variables, each with a type of spec §7.3, and evaluates it for each value. It is pure (spec §8.2): it reads only those variables, so `md`, the `md.` functions that read the render or the locale (`md.today()`, `md.number(value, 1)`) and a timestamp's getter without a time zone (`t.getHours()`; `t.getHours("+02:00")` is pure) are refused when it is compiled, and its result is the same wherever it runs. The formatting functions given a locale are pure (`md.number(value, 1, "de-DE")`), as are reading by one, `md.parseNumber(text, "de-DE")` and `md.parseDate(text, "de-DE")`: their result is the same for the same locale data. A time zone is an offset or an IANA name (`t.getHours("Europe/Istanbul")`), read from the module's own copy of the tzdb, never the host's, so a getter naming a zone gives the same result for the same tzdb release, which `tzdbVersion()` gives.

```ts
import { init, PureExpression, PureExpressionError } from "@compmd/processor";

await init();
const show = new PureExpression('"%d:%02d".format([int(value) / 60, int(value) % 60])', { value: "number" });
show.resultType;              // "string"
show.evaluate({ value: 65 }); // { value: "1:05" }

try {
  new PureExpression("md.number(value, 1)", { value: "number" });
} catch (error) {
  if (error instanceof PureExpressionError) report(error.diagnostic); // F024 at line 1, column 4
}
```

- **`new PureExpression(source, variables)`** throws a `PureExpressionError` with the F024 (`diagnostic`) when the expression isn't pure or isn't an expression; an `Error` when a variable's type isn't one.
- **A variable may be one of the host's objects:** `new PureExpression("row.project.owner.name", { row: "Task" }, { types, objectField })` types `row` by the host's `Task`, and `evaluate({ row: { $object: "Task", id: "t1" } })` reads its fields through `objectField`, afresh at each evaluation, as a document does.
- **`resultType`** is the type it gives, as the checker writes it: `string`, `optional(double)`.
- **`evaluate(values)`** gives `{value}`, as JSON (an optional none is `null`), or `{error}`, its F024 at its line and column in the expression; each evaluation is bounded, as a document's is.
- `free()` releases the module's memory for it.

## Component analysis

**`@compmd/processor/components`** is the component reader, a module of its own (about 160 KB gzipped), so a page that only renders never loads it. It reads what a JSX, TSX or Svelte 5 component takes from its source: a React component's default export's first parameter, a Svelte component's `$props()`, each prop with its type where TypeScript states one. Give its `readProps` to `process` or an open document, and each host-language component with a signature fence is checked against it (spec §7.1, component analysis): W104 for a declared param or slot with no prop, a prop whose type doesn't take the declared one, and a prop the signature doesn't declare. A component whose props it can't read is left unchecked.

```ts
import { init, process, OpenDocument } from "@compmd/processor";
import { init as initComponents, readProps } from "@compmd/processor/components";

await Promise.all([init(), initComponents()]);
const { diagnostics } = process(request, { componentReader: readProps });
const document = new OpenDocument(request, { componentReader: readProps }); // each edit is checked too
```

A host may give its own reader instead: any `(language, code) => Props | undefined`.

## How it is built

- The Rust crate `compmd-wasm` in this folder is the binding: `process`, `sources`, `frontmatter`, `components` and the classes `Document` and `PureExpression` take and give JSON text, through `wasm-bindgen`. The request (`src/request.rs`), the open document (`src/document.rs`), the host's data and objects (`src/host_data.rs`), the pure expression (`src/pure.rs`) and the UTF-16 positions (`src/text.rs`) are tested natively, within the workspace's coverage gate; `src/lib.rs` only passes them through, `src/reader.rs` calls a host's component reader, and `src/objects.rs` its `objectField`, through `src/object-field-json.ts`, which writes its answer as JSON text.
- The crate `compmd-components-wasm` in `components/` is the component reader's binding (`compmd-components`), written to `pkg/components/`; `src/components.ts` types it.
- The text kept with an open document has each line's start in bytes, UTF-16 units and code points, so a position is found in its line. An edit that removes a leading byte order mark, or writes text before it, changes where the processor starts counting, so it is sent as an edit of the whole text.
- It is built size-optimized: the workspace's `wasm` profile, with `opt-level = "z"`, LTO and one codegen unit.
- `wasm-bindgen --target web` writes the JavaScript glue to `pkg/`. The `package.json` it writes there is removed, since it has no `"type": "module"`, which made TypeScript read the glue as CommonJS and `init` as no function.
- `src/index.ts` parses both ways, gives the types, and keeps an open document's expanded tree (`OpenDocument`).
  - The expanded tree's types are `@compmd/render`'s, the splice's too.
  - The parse tree's types are in `src/parse-tree.ts`, following [the tree schema](https://github.com/comp-markdown/compmd/blob/main/conformance/compmd-tree.schema.json).

## Commands

These need the Rust toolchain of the workspace (with the `wasm32-unknown-unknown` target) and the `wasm-bindgen` CLI at the version `Cargo.toml` pins (`cargo install wasm-bindgen-cli --version 0.2.129`). `@compmd/render` must be built first (`pnpm -r build` from the root does both).

```sh
pnpm lint    # eslint and tsc
pnpm build   # the module, then dist/
pnpm test    # the binding: the spec's complete example as its conformance case expects, errors, Intl's zones, edits of open documents against processing from scratch
pnpm bench   # size and speed against the budgets
```

## Budgets

`pnpm bench` measures the module's size and times it in a worker in Chrome (the installed one) and WebKit (Playwright's; `pnpm exec playwright-core install webkit` once), with origins on and JSON in and out included. It fails when a budget is exceeded.

- **`process`:** each run is a keystroke. The text changes, and the whole request is processed again.
- **A keystroke in an open document:** a character typed into a paragraph in the middle of the body, then deleted, in turn. It is timed in the module alone (the processing, with the splice as JSON text), and through `OpenDocument`, which also parses the splice and moves the origins after it. The 500 KB body is the 52 KB one ten times.

The module is 808 KB gzipped, against a budget of 1 MB. Times, p95:

| Document | Budget | Chrome 156 | WebKit (Safari 27.2) |
|---|---|---|---|
| `process`: the spec's complete example (4 KB) | ≤ 14 ms | 3.0 ms | 2.4 ms |
| `process`: a changelog of 12 releases and 128 changes | ≤ 48 ms | 4.0 ms | 3.4 ms |
| `process`: a 52 KB body | ≤ 48 ms | 10.3 ms | 10.4 ms |
| A keystroke in 52 KB, processing | ≤ 1 ms | 0.10 ms | 0.10 ms |
| A keystroke in 52 KB, with the splice applied | | 0.15 ms | 0.16 ms |
| A keystroke in 500 KB, processing | ≤ 1 ms | 0.30 ms | 0.28 ms |
| A keystroke in 500 KB, with the splice applied | | 0.82 ms | 0.82 ms |

The budgets for `process` are one frame (16 ms) from key press to paint for a short document and 50 ms for a long one, less the renderer's 2 ms. A keystroke's budget is the target of incremental processing. Measured on 2026-10-29 on an Apple M4, after the positional hints; loading the module takes 10 to 15 ms.

## Stable surface

What this package keeps from one minor version to the next ([compatibility](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)): the entry points below, and the functions and types each exports, as its type declarations list them. Anything else, its files outside `exports` included, is internal.

- `@compmd/processor`: the processor (`init`, `process`, `sources`, `OpenDocument`, `OpenDocumentJson`, `PureExpression`) and the parse tree's types.
- `@compmd/processor/compmd_wasm_bg.wasm`: the processor's WebAssembly module, for a bundler or server that needs its URL.
- `@compmd/processor/components`: the component reader, `readProps`, a module of its own.
- `@compmd/processor/compmd_components_wasm_bg.wasm`: the component reader's WebAssembly module, for a bundler or server that needs its URL.

## License

[Apache 2.0](https://github.com/comp-markdown/compmd/blob/main/LICENSE-CODE). Copyright © 2026 Hakan Serce.
