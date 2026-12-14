# CompMD packs on a registry, version 1

A companion to the [CompMD specification](compmd-spec-v1.md), for pack authors, for hosts that fetch packs from a registry, and for tools that list packs. The spec says what a pack is to a document (§6.4); this document says what a pack published to an npm registry must be, how a host reads one, what a library pack is, and what a pack index is (section 6). A reader skips what it doesn't use: a host that fetches packs and lists none, section 6; a tool that only reads an index, sections 3 to 5. It is versioned with the spec: version 1 of each goes together, and every change to it has an entry in the [changelog](CHANGELOG.md).

**Version 1.1, with the spec. Last changed 2026-12-14, in 1.1.**

## 1. Conventions

- The key words MUST, MUST NOT, SHOULD and MAY are used as in RFC 2119.
- A **registry** is a server that speaks npm's registry protocol: npm's own, a mirror, a private registry or a proxy. A **host** is the application whose processor renders documents; its configuration names its registries (section 4).
- A **registry pack** is a pack published to a registry as an npm package (spec §6.4). A **library pack** is a package that holds a library packs share (section 5); it has no document.
- A **pack index** is a set of JSON files that describe registry packs, an entry for each version, for tools that list them (section 6).

## 2. A pack on a registry

A registry pack is a CompMD pack as spec §6.4 says: an npm package whose `package.json` is its manifest (F022 when `md.export` disagrees with it), whose document the `compmd` field names, and whose integrity is the hash the registry publishes for its tarball. In addition:

- **Its name is scoped**, `@scope/name`, as every pack's is; `@compmd/*` is reserved. No prefix is required: an import always names a pack in full, and the field and keyword below say what it is. A scope that publishes a library and a pack of the same name MAY prefix the pack's with `compmd-` (`@acme/charts`, a React library, beside `@acme/compmd-charts`, its pack).
- **It says it is a pack**, in its `package.json`:
  - the `compmd` field SHOULD be written, even when it names the default document (`"compmd": "index.comp.md"`, or `"compmd": { "document": "index.comp.md" }`). A registry keeps every field in a version's manifest, so a tool can tell a pack from other packages without its tarball. A host still reads a package without the field as spec §6.4 says.
  - its `keywords` SHOULD include `compmd-pack`, which a registry's search indexes, so a search for `keywords:compmd-pack` lists packs. Only packs use this keyword; packages that help build packs use `compmd`.
- **The spec version it is written for** SHOULD be given, a library pack's too: `"compmd": { "document": "index.comp.md", "spec": "1.0" }`, as spec §6.4 says. A pack without one is written for `1.0`, so a pack published before the field keeps loading as it did; one written for a later minor version says so, and a processor that implements an earlier one warns (W110).
- **Its content languages** MAY be listed, for editors and highlighters, when its code renderers read a language that isn't Markdown (spec §7.7): `"compmd": { "document": "index.comp.md", "languages": [{ "id": "mermaid", "textmate": "grammars/mermaid.tmLanguage.json", "treeSitter": "grammars/mermaid.wasm", "aliases": ["mmd"], "extensions": [".mmd"] }] }`. Each entry's `id` is a language one of its renderers `renders`; `textmate` and `treeSitter` are the paths of grammar files in the pack, a TextMate grammar (JSON) and a tree-sitter grammar (WebAssembly); `aliases`, `languageId` (an editor's name for it) and `extensions` are the names other tools know it by. All but `id` are optional. A grammar is data: a tool that uses it runs it where it would run the pack's code. The entries never change how a document renders, and a processor ignores them.
- **Its category** MAY be given, for registries, sites and editors that list packs: `"compmd": { "document": "index.comp.md", "category": "data" }`, a short label of the pack's choosing: lowercase letters and digits, words joined by `-`, at most 32 characters (`data`, `maps`, `sheet-music`). This companion lists no categories: a tool chooses the labels it knows, their order and their headings, and lists any other as written. It never changes how a document renders, and a processor ignores it. A tool that finds a value not of that form lists the pack under `other`.
- **Its demo** MAY be named, for sites, playgrounds and editors that show packs: `"compmd": { "document": "index.comp.md", "demo": "demo.comp.md" }`. It is a CompMD document of the pack that shows its components, each use with its source, importing the pack by its name as any document does. The files it reads (data, documents it imports) are files of the pack beside it. It never changes how a document renders, and a processor ignores it.
- **Its picture** MAY be named, for lists of packs: `"compmd": { "document": "index.comp.md", "preview": "preview.png" }`. It is an image file of the pack, PNG, WebP or JPEG, of at most 200 KB, shown at an aspect ratio of 16:9, of what its components draw. A tool that finds another kind of file, or a larger one, shows none.
- **Its components' pictures** MAY be named, for lists of components: `"compmd": { "document": "index.comp.md", "previews": { "timeline": "previews/timeline.png", "event": "previews/event.png" } }`, a map from a component its document exports to an image file of the pack, each as its picture is (PNG, WebP or JPEG, at most 200 KB, 16:9), of what that component draws. A list of components shows a component's own picture, else the pack's. A tool shows none for a name the pack doesn't export, or for a file that isn't such an image.
- **Its components' cards** MAY be shared, for lists of components, when several components are kinds of one: `"compmd": { "document": "index.comp.md", "cards": { "qr-code": ["qr-wifi", "qr-contact", "qr-event"] } }`, a map from a component its document exports to others it exports, in the order a card names them. A list of components names those on that component's card and gives them none of their own; a search finds the card by their names and keywords too. Unlike a `parent` (spec §7.3), they are used anywhere. A tool ignores a name the pack doesn't export and a component that names a `parent`, in either place; a card named on another card, as its own name in its list; and a component named on a card before, so each is on one card at most.
- **Each built module SHOULD be one file**, with no relative imports, so it loads where it is passed as text (spec §6.4). Its imports are only its binding's runtime and the libraries its pack names in `peerDependencies` (spec §7.6); every other library it uses is bundled in. A pack whose modules import files of their own is still a pack, but a host that can't load them renders those components' fallbacks with W121.
- **Its `dependencies` are never installed** by a host. What its components use is bundled into their modules, and the packs it imports are its document's `md.import`, which the host resolves (section 3). `dependencies` MAY still list what its build used.
- **Its `files`** SHOULD leave out what a host never reads (sources, tests), so its tarball is small. A host reads only `package.json`, the pack's documents and the files they import.
- **Its size** counts against the host's cap, if the host sets one: the version's unpacked size, which the registry's metadata states (section 3).

## 3. How a host reads a registry pack

A host that fetches a document's packs from a registry resolves them before processing, as it fetches the document's data:

1. **Which packs.** The packs the document imports that the host doesn't hold, and then those the fetched packs' documents import, until none is missing. A pack's imports go through the same host's registries and policy as the document's: a pack can't name a registry.
2. **Which version.** A range resolves to the newest version in the registry's list that matches it (spec §6.1). None matching is F026.
3. **Policy first.** Before anything is downloaded, the host applies its configuration (spec §6.4): a pack it doesn't allow or denies is F026; so is a version whose unpacked size, from the registry's metadata, exceeds its cap.
4. **The tarball, checked.** The host downloads the version's tarball and MUST check it against the integrity the registry's metadata gives for it (`dist.integrity`) and, when the import pins one, against the import's `integrity` (F035 when either doesn't match). Nothing in the pack is used that the tarball's hash doesn't cover.
5. **Its files.** The tarball is a gzipped tar of the package under `package/`. The host reads `package.json` from it (never from the registry's metadata alone), the document its `compmd` field names, and the files the pack's documents import. A built module is loaded from these files, by its place in the pack (spec §6.4).

A version's tarball never changes, so a host MAY keep what it fetched by its integrity, and serve a pinned import from that cache without fetching. A host MAY keep a pack's version list for as long as the registry says it may be cached.

A registry pack's components run in the host's sandbox, at the trust its configuration gives them (spec §15): strict unless it says otherwise. So any published pack a document imports can do there whatever a sandbox can't stop, not only the packs the host chose. One example is a frame that keeps running and never yields, which WebKit can't stop because it runs such frames in the page's own process. A host that fetches from a registry and doesn't want that MAY allow only the packs its configuration lists (spec §6.4).

## 4. Who fetches

Which registries a host uses is its configuration, by scope with a default for every other scope, as npm's `.npmrc` does. A document never names a registry, and neither does a pack, so neither can make a host or a reader's browser contact a server of its choosing. Without a registry in its configuration, an import of a pack the host doesn't have is F026.

- **By default, the host fetches**, itself or through its own proxy or cache, so the registry learns nothing about who reads which document (spec §6.4, §15 *Privacy*).
- **The reader's browser MAY fetch directly**, from the registries the host's configuration names, when that configuration says so; a host with no server, such as a static site, may need to. The registry then learns the reader's address, the time, and the names and versions of the packs the document imports, never the document or what it shows. The host SHOULD tell its readers. Such requests MUST send no cookies or other credentials, and carry nothing from the document but the names and versions of its imports. A document can never choose this; only the host's configuration can.
- **Even when the host fetches, a registry can count.** npm publishes how many times each version was downloaded, so a pack's publisher can tell that a version was fetched somewhere, at least once per host or cache that fetched it. A host that keeps what it fetched (section 3) tells no more than that. A host that wants to tell less MAY accept from a registry only imports that pin an exact version with its `integrity`, so that what it already keeps answers them.

## 5. Library packs

A library pack holds one library that packs share, so a sandbox loads one copy instead of each pack bundling its own: worth it for large libraries several packs use (three.js, KaTeX).

- **It says it is one** with an object in the `compmd` field that has `library`: `"compmd": { "library": "dist/index.js" }`, the path of its one module file. It has no document and no components. Its name is scoped, like a pack's, and SHOULD say what it wraps. Its version is its own, chosen by its author as any package's: it SHOULD say which version of the library it holds, in its README (`@kit/three@1.2.0` holds three.js 0.170.0).
- **Its module is one file**, an ES module whose only imports are the runtimes and other libraries by name, never by relative path.
- **A pack uses it** by naming it in `peerDependencies` (`"@kit/three": "^0.170"`) and importing it by that name in its components' code. A host that offers no library of that name (spec §6.3) resolves it from its registries like a pack (section 3), under the same policy. A library pack uses other libraries the same way, by naming them in its own `peerDependencies`.
- **One version per document.** For each library, the host uses the newest version that matches every range the document's packs ask for. When no version matches them all, each range gets its own, unless the library says it can't have two copies in one sandbox: `"compmd": { "library": …, "single": true }`. Then the version is the one the first pack to ask gets, in the order the document's imports resolve, and each pack whose range it doesn't match gets W121 on its import, naming the library, both ranges and the version the document has (spec §6.4); its components that don't use the library still render.
- **A library that can't be had** is W121 on the import of the pack that names it, saying why: the host denies or refuses it, or doesn't allow it under its configuration's `imports`; no version matches; the package isn't a library pack; or libraries name each other in a cycle. The pack's components that don't use it still render.
- **It runs at the level of the pack that imports it**, in that pack's sandbox, and adds no trust of its own (spec §15).

## 6. The pack index

A pack index describes registry packs, one entry for each version, generated from the pack itself, so a tool (a site, an editor, a playground) can show what a pack is, what its components take and how to use it, without fetching or running it. It holds no pack's code: a pack is fetched from its registry, as sections 3 and 4 say.

### 6.1 Terms

- An **index** is a set of JSON files served over HTTPS under one **root**, a URL ending in `/v1/` (`https://index.compmd.dev/v1/` for CompMD's own). A **client** is a tool that reads one. Whoever runs an index runs its **builder**, which writes the files.
- A **listed pack** is a registry pack the index describes. How a pack comes to be listed is the index's own choice (section 6.7).
- An **entry** is what the index says of one version of one listed pack (section 6.4). A **built-in** is a pack a processor builds in (spec §6.4), `@compmd/core` or another `@compmd/` pack, described with the processor's version as its own.
- Every file is UTF-8 JSON, served as `application/json`, and SHOULD be served with `Access-Control-Allow-Origin: *`, so a page on any origin can read it. Every object has `format: 1`, this section's version, and a client ignores keys it doesn't know. Each file has a JSON Schema in [`schemas/index-v1/`](schemas/index-v1/).

### 6.2 The files

| Path, under the root | What |
|---|---|
| `packs.json` | every listed pack, as a list shows it (section 6.3) |
| `names.json` | each component name to the packs that give it (section 6.3) |
| `packs/<scope>/<name>/<version>.json` | the entry of one version: `packs/@comp-markdown/chart/0.1.0.json` (section 6.4) |
| `packs/<scope>/<name>/<version>/<path>` | a file of that version the entry names, its demo's and its picture: `packs/@comp-markdown/chart/0.1.0/demo.comp.md` (section 6.5) |

A client reads `packs.json` (or `names.json`) first, then the entry of a pack it shows. `packs.json` and `names.json` change as packs and versions are listed; an entry and its files never change but as section 6.6 says, so a client MAY keep them as long as it likes.

### 6.3 The lists

**`packs.json`** is `{format, generated, packs}`: `generated`, when the builder wrote it (an RFC 3339 time), and `packs`, every listed pack that isn't withdrawn, by name. Each is:

| Key | What |
|---|---|
| `name` | the pack's name, `@scope/name` |
| `builtIn` | `true` for a built-in; absent otherwise |
| `category` | its newest version's category (section 2), absent when it gives none or a value not of a category's form |
| `summary` | its newest version's description, one line |
| `components` | its newest version's component names, in its document's order |
| `componentSummaries` | its newest version's components as a list of components shows them, so a client shows one without reading the entry: each that names no `parent` (spec §7.3) and isn't on another's card (section 6.4's `cards`), in its document's order, as `{name, summary, preview, category, parts, also, keywords}`, each key but `name` absent when it has nothing to say: `summary`, the first line of its signature's `doc`; `preview`, its own picture (section 6.4's `previews`), a path under the root; `category`, its signature's, when it is of a category's form; `parts`, the names of the components whose `parent` names it, in order; `also`, the components on its card, in its `cards` order; `keywords`, its signature's, then those of the components in `also`, then its pack's `package.json` keywords but `compmd` and `compmd-pack`, each once |
| `functions` | its newest version's function names (spec §7.9), in its document's order; absent when it exports none |
| `functionSummaries` | its newest version's functions as a list shows them, in the same order, as `{name, summary}`: `summary`, the first line of the function's `doc`, absent when it has none; absent when it exports none |
| `preview` | its newest version's picture, a path under the root, absent when it names none |
| `versions` | its versions that have an entry and aren't withdrawn, newest first, as semver orders them |

**`names.json`** is `{format, names}`: `names` maps each component name to the names of the packs whose newest version gives it, a built-in first, then by name. A name two packs give is listed with both: a client offers both (section 6.8).

### 6.4 An entry

An entry is the object at `packs/<scope>/<name>/<version>.json`. What it says comes from the version's files: its `package.json`, its document processed as a processor validates it (spec §7.3), and the files its `compmd` object names (section 2). A key with nothing to say is absent.

| Key | What |
|---|---|
| `format` | `1` |
| `name`, `version` | the pack's name and the version, as its `package.json` gives them |
| `builtIn` | `true` for a built-in, whose `version` is the processor's; it has none of the registry's keys below |
| `integrity` | the version's tarball's integrity, as the registry publishes it (`sha512-…`) |
| `published` | when the registry says the version was published, an RFC 3339 time |
| `unpackedSize` | the size of its files, in bytes, as the registry gives it |
| `description`, `license`, `repository`, `homepage`, `keywords` | from its `package.json`: `repository` as a URL |
| `category`, `languages` | its `compmd` object's (section 2); `category` only when it is of a category's form |
| `spec` | the spec version it is written for (section 2), `1.0` when it names none |
| `peerDependencies` | from its `package.json`: what it needs from the processor (spec §6.4) |
| `components` | each component its document exports, in its order: `name`; `kind`, `compmd` for a definition, `code` for a host-language component, or `host` for one the host implements (spec §7.1); `language`, a host-language component's (`jsx`, `svelte`, …); and `signature`, as the parse tree writes it (spec §12.1) |
| `fonts` | the names of the fonts its document exports (spec §9.4) |
| `functions` | each function its document exports (spec §7.9), in its order: `name`, and `signature`, `{params, returns, doc}` as the parse tree writes it (spec §12.1). A client shows a function as it is called, with its namespace (`qrCode.wifiEscape(text: string) → string`) |
| `readme` | its `README.md`, as Markdown, when it has one |
| `demo` | `{path, files}`: its demo's path, and every file the demo reads (data, the documents it imports), each a path in the pack, the demo's own first; the files are served as section 6.5 says |
| `preview` | its picture's path in the pack, served as section 6.5 says |
| `previews` | its components' pictures: each component's name to its picture's path in the pack, served as section 6.5 says |
| `cards` | its components' shared cards (section 2): each component's name to the components on its card, in order, as section 6.7 keeps them |
| `withdrawn` | `{reason, at}`, when the version is withdrawn (section 6.6) |

### 6.5 A version's files

The files an entry's `demo`, `preview` and `previews` name are served at `packs/<scope>/<name>/<version>/<path>`, byte for byte as the version's tarball has them, checked against its `integrity`. They are documents, data and an image, never code. A demo imports its pack by name, as any document does: a client that shows it fetches the pack from a registry, as a host fetches any registry pack (section 3), and renders the demo with its files as the document's own.

### 6.6 What never changes, and withdrawal

- **An entry is written once.** A registry never changes a published version, so neither does its entry: the builder writes an entry for a version that has none, and never writes it again but to add `withdrawn`.
- **Withdrawn.** A version is withdrawn when its pack leaves the listing, or when its registry deprecates or unpublishes it: its entry gains `withdrawn`, `{reason, at}`, and stays, so a link or a kept copy doesn't silently change meaning. `packs.json` and `names.json` leave out a withdrawn version, and a pack all of whose versions are withdrawn.
- **The built-ins** have an entry for each processor version the index describes.

### 6.7 Running an index

What follows is how an index stays truthful; how packs come to be listed (a reviewed list, a search of a registry) is the index's own choice.

- **The builder SHOULD run no pack code.** It reads a version's files and processes its documents, as a processor validates a document, which runs no component. What an entry says of a component is what its signature says.
- **It checks what it reads**, as a host does (section 3): a tarball against its registry's `integrity`, before reading any file of it, and its size against the cap a host applies (spec §6.4); a version that fails either has no entry. So does a version whose document has an F diagnostic (spec §10): an index describes packs a host can load.
- **A picture** is kept only when it is a PNG, WebP or JPEG file of at most 200 KB (section 2); otherwise the entry has no `preview`. The same holds for each of `previews`, which also keeps only the components the entry lists.
- **Shared cards** are kept as section 2 says: `cards` leaves out what a tool ignores, and a card left with no component on it; the entry has no `cards` when none is left.
- **Listing grants no trust.** An index says what a pack is and that it is described truthfully. A host runs a listed pack's code at the level its own configuration gives (spec §15), strict by default, as any registry pack's.

### 6.8 What a client does

- **The version a document imports.** A client that shows a pack for a document's import shows the entry of the newest version its range matches, as a host resolves the import (spec §6.4); otherwise the newest version.
- **Suggest, never import alone.** A client MAY offer a listed pack for a name a document uses that nothing gives it (spec F002), from `names.json`, with the entry's docs. It MUST NOT add an import, a registry or any other change to a document or its configuration without the writer's choosing it.
- **Text from an entry is the pack author's.** Its `readme`, `description`, `doc`s and examples are shown as Markdown with raw HTML as the spec treats it (spec §2.3), and a demo is rendered as any document, its components in the sandbox at the level the client's host gives the pack.
- **Unreachable.** A client that can't read the index works without it: it MAY use what it kept, and says nothing is listed when it has nothing.
