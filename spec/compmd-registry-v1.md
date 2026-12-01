# CompMD packs on a registry, version 1 (draft)

A companion to the [CompMD specification](compmd-spec-v1.md), for pack authors and for hosts that fetch packs from a registry. The spec says what a pack is to a document (§6.4); this document says what a pack published to an npm registry must be, how a host reads one, and what a library pack is. It is versioned with the spec: version 1 of each goes together, and every change to it has an entry in the [changelog](CHANGELOG.md).

**Version 1.0-draft.24, with the spec. Last changed 2026-11-28, in 1.0-draft.22.**

## 1. Conventions

- The key words MUST, MUST NOT, SHOULD and MAY are used as in RFC 2119.
- A **registry** is a server that speaks npm's registry protocol: npm's own, a mirror, a private registry or a proxy. A **host** is the application whose processor renders documents; its configuration names its registries (section 4).
- A **registry pack** is a pack published to a registry as an npm package (spec §6.4). A **library pack** is a package that holds a library packs share (section 5); it has no document.

## 2. A pack on a registry

A registry pack is a CompMD pack as spec §6.4 says: an npm package whose `package.json` is its manifest (F022 when `md.export` disagrees with it), whose document the `compmd` field names, and whose integrity is the hash the registry publishes for its tarball. In addition:

- **Its name is scoped**, `@scope/name`, as every pack's is; `@compmd/*` is reserved. No prefix is required: an import always names a pack in full, and the field and keyword below say what it is. A scope that publishes a library and a pack of the same name MAY prefix the pack's with `compmd-` (`@acme/charts`, a React library, beside `@acme/compmd-charts`, its pack).
- **It says it is a pack**, in its `package.json`:
  - the `compmd` field SHOULD be written, even when it names the default document (`"compmd": "index.comp.md"`, or `"compmd": { "document": "index.comp.md" }`). A registry keeps every field in a version's manifest, so a tool can tell a pack from other packages without its tarball. A host still reads a package without the field as spec §6.4 says.
  - its `keywords` SHOULD include `compmd-pack`, which a registry's search indexes, so a search for `keywords:compmd-pack` lists packs. Only packs use this keyword; packages that help build packs use `compmd`.
- **Its content languages** MAY be listed, for editors and highlighters, when its code renderers read a language that isn't Markdown (spec §7.7): `"compmd": { "document": "index.comp.md", "languages": [{ "id": "mermaid", "textmate": "grammars/mermaid.tmLanguage.json", "treeSitter": "grammars/mermaid.wasm", "aliases": ["mmd"], "extensions": [".mmd"] }] }`. Each entry's `id` is a language one of its renderers `renders`; `textmate` and `treeSitter` are the paths of grammar files in the pack, a TextMate grammar (JSON) and a tree-sitter grammar (WebAssembly); `aliases`, `languageId` (an editor's name for it) and `extensions` are the names other tools know it by. All but `id` are optional. A grammar is data: a tool that uses it runs it where it would run the pack's code. The entries never change how a document renders, and a processor ignores them.
- **Its category** MAY be given, for registries, sites and editors that list packs: `"compmd": { "document": "index.comp.md", "category": "data" }`, one of `text`, `layout`, `media`, `data`, `diagrams`, `music`, `embeds` and `other`. It never changes how a document renders, and a processor ignores it. A tool that finds another value lists the pack under `other`.
- **Its demo** MAY be named, for sites, playgrounds and editors that show packs: `"compmd": { "document": "index.comp.md", "demo": "demo.comp.md" }`. It is a CompMD document of the pack that shows its components, each use with its source, importing the pack by its name as any document does. The files it reads (data, documents it imports) are files of the pack beside it. It never changes how a document renders, and a processor ignores it.
- **Its picture** MAY be named, for lists of packs: `"compmd": { "document": "index.comp.md", "preview": "preview.png" }`. It is an image file of the pack, PNG, WebP or JPEG, of at most 200 KB, shown at an aspect ratio of 16:9, of what its components draw. A tool that finds another kind of file, or a larger one, shows none.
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

- **It says it is one** with an object in the `compmd` field that has `library`: `"compmd": { "library": "dist/index.js" }`, the path of its one module file. It has no document and no components. Its name is scoped, like a pack's, and SHOULD say what it wraps, with the library's version as its own (`@kit/three@0.170.0` is three.js 0.170.0).
- **Its module is one file**, an ES module whose only imports are the runtimes and other libraries by name, never by relative path.
- **A pack uses it** by naming it in `peerDependencies` (`"@kit/three": "^0.170"`) and importing it by that name in its components' code. A host that offers no library of that name (spec §6.3) resolves it from its registries like a pack (section 3), under the same policy. A library pack uses other libraries the same way, by naming them in its own `peerDependencies`.
- **One version per document.** For each library, the host uses the newest version that matches every range the document's packs ask for. When no version matches them all, each range gets its own, unless the library says it can't have two copies in one sandbox: `"compmd": { "library": …, "single": true }`. Then the version is the one the first pack to ask gets, in the order the document's imports resolve, and each pack whose range it doesn't match gets W121 on its import, naming the library, both ranges and the version the document has (spec §6.4); its components that don't use the library still render.
- **A library that can't be had** is W121 on the import of the pack that names it, saying why: the host denies or refuses it, or doesn't allow it under its configuration's `imports`; no version matches; the package isn't a library pack; or libraries name each other in a cycle. The pack's components that don't use it still render.
- **It runs at the level of the pack that imports it**, in that pack's sandbox, and adds no trust of its own (spec §15).
