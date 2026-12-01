# The CompMD pack index, version 1 (draft)

A companion to the [CompMD specification](compmd-spec-v1.md) and to [*CompMD packs on a registry*](compmd-registry-v1.md), for tools that list packs (sites, editors, playgrounds) and for whoever runs an index. A pack index describes packs published to a registry, one entry for each version, generated from the pack itself, so a tool can show what a pack is, what its components take and how to use it, without fetching or running it. An index holds no pack's code: packs are fetched from their registry, as the registry companion says. It is versioned with the spec, and every change to it has an entry in the [changelog](CHANGELOG.md).

**Version 1.0-draft.24, with the spec. Last changed 2026-12-01, in 1.0-draft.24.**

## 1. Conventions

- The key words MUST, MUST NOT, SHOULD and MAY are used as in RFC 2119.
- An **index** is a set of JSON files served over HTTPS under one **root**, a URL ending in `/v1/` (`https://index.compmd.dev/v1/` for CompMD's own). A **client** is a tool that reads one. Whoever runs an index runs its **builder**, which writes the files.
- A **listed pack** is a registry pack (the registry companion, section 2) the index describes. How a pack comes to be listed is the index's own choice (section 7).
- An **entry** is what the index says of one version of one listed pack (section 4). A **built-in** is a pack a processor builds in (spec §6.4), `@compmd/core` or another `@compmd/` pack, described with the processor's version as its own.
- Every file is UTF-8 JSON, served as `application/json`, and SHOULD be served with `Access-Control-Allow-Origin: *`, so a page on any origin can read it. Every object has `format: 1`, this companion's version, and a client ignores keys it doesn't know. Each file has a JSON Schema in [`schemas/index-v1/`](schemas/index-v1/).

## 2. The files

| Path, under the root | What |
|---|---|
| `packs.json` | every listed pack, as a list shows it (section 3) |
| `names.json` | each component name to the packs that give it (section 3) |
| `packs/<scope>/<name>/<version>.json` | the entry of one version: `packs/@comp-markdown/chart/0.1.0.json` (section 4) |
| `packs/<scope>/<name>/<version>/<path>` | a file of that version the entry names, its demo's and its picture: `packs/@comp-markdown/chart/0.1.0/demo.comp.md` (section 5) |

A client reads `packs.json` (or `names.json`) first, then the entry of a pack it shows. `packs.json` and `names.json` change as packs and versions are listed; an entry and its files never change but as section 6 says, so a client MAY keep them as long as it likes.

## 3. The lists

**`packs.json`** is `{format, generated, packs}`: `generated`, when the builder wrote it (an RFC 3339 time), and `packs`, every listed pack that isn't withdrawn, by name. Each is:

| Key | What |
|---|---|
| `name` | the pack's name, `@scope/name` |
| `builtIn` | `true` for a built-in; absent otherwise |
| `category` | its newest version's category (the registry companion), absent when it gives none |
| `summary` | its newest version's description, one line |
| `components` | its newest version's component names, in its document's order |
| `preview` | its newest version's picture, a path under the root, absent when it names none |
| `versions` | its versions that have an entry and aren't withdrawn, newest first, as semver orders them |

**`names.json`** is `{format, names}`: `names` maps each component name to the names of the packs whose newest version gives it, a built-in first, then by name. A name two packs give is listed with both: a client offers both (section 8).

## 4. An entry

An entry is the object at `packs/<scope>/<name>/<version>.json`. What it says comes from the version's files: its `package.json`, its document processed as a processor validates it (spec §7.3), and the files its `compmd` object names. A key with nothing to say is absent.

| Key | What |
|---|---|
| `format` | `1` |
| `name`, `version` | the pack's name and the version, as its `package.json` gives them |
| `builtIn` | `true` for a built-in, whose `version` is the processor's; it has none of the registry's keys below |
| `integrity` | the version's tarball's integrity, as the registry publishes it (`sha512-…`) |
| `published` | when the registry says the version was published, an RFC 3339 time |
| `unpackedSize` | the size of its files, in bytes, as the registry gives it |
| `description`, `license`, `repository`, `homepage`, `keywords` | from its `package.json`: `repository` as a URL |
| `category`, `languages` | its `compmd` object's (the registry companion) |
| `peerDependencies` | from its `package.json`: what it needs from the processor (spec §6.4) |
| `components` | each component its document exports, in its order: `name`; `kind`, `compmd` for a definition, `code` for a host-language component, or `host` for one the host implements (spec §7.1); `language`, a host-language component's (`jsx`, `svelte`, …); and `signature`, as the parse tree writes it (spec §12.1) |
| `fonts` | the names of the fonts its document exports (spec §9.4) |
| `readme` | its `README.md`, as Markdown, when it has one |
| `demo` | `{path, files}`: its demo's path, and every file the demo reads (data, the documents it imports), each a path in the pack, the demo's own first; the files are served as section 5 says |
| `preview` | its picture's path in the pack, served as section 5 says |
| `withdrawn` | `{reason, at}`, when the version is withdrawn (section 6) |

## 5. A version's files

The files an entry's `demo` and `preview` name are served at `packs/<scope>/<name>/<version>/<path>`, byte for byte as the version's tarball has them, checked against its `integrity`. They are documents, data and an image, never code. A demo imports its pack by name, as any document does (the registry companion): a client that shows it fetches the pack from a registry, as a host fetches any registry pack, and renders the demo with its files as the document's own.

## 6. What never changes, and withdrawal

- **An entry is written once.** A registry never changes a published version, so neither does its entry: the builder writes an entry for a version that has none, and never writes it again but to add `withdrawn`.
- **Withdrawn.** A version is withdrawn when its pack leaves the listing, or when its registry deprecates or unpublishes it: its entry gains `withdrawn`, `{reason, at}`, and stays, so a link or a kept copy doesn't silently change meaning. `packs.json` and `names.json` leave out a withdrawn version, and a pack all of whose versions are withdrawn.
- **The built-ins** have an entry for each processor version the index describes.

## 7. Running an index

What follows is how an index stays truthful; how packs come to be listed (a reviewed list, a search of a registry) is the index's own choice.

- **The builder SHOULD run no pack code.** It reads a version's files and processes its documents, as a processor validates a document, which runs no component. What an entry says of a component is what its signature says.
- **It checks what it reads:** a tarball against its registry's `integrity`, before reading any file of it, and its size against the cap a host applies (spec §6.4); a version that fails either has no entry. So does a version whose document has an F diagnostic (spec §10): an index describes packs a host can load.
- **A picture** is kept only when it is a PNG, WebP or JPEG file of at most 200 KB (the registry companion); otherwise the entry has no `preview`.
- **Listing grants no trust.** An index says what a pack is and that it is described truthfully. A host runs a listed pack's code at the level its own configuration gives (spec §15), strict by default, as any registry pack's.

## 8. What a client does

- **The version a document imports.** A client that shows a pack for a document's import shows the entry of the newest version its range matches, as a host resolves the import (spec §6.4); otherwise the newest version.
- **Suggest, never import alone.** A client MAY offer a listed pack for a name a document uses that nothing gives it (spec F002), from `names.json`, with the entry's docs. It MUST NOT add an import, a registry or any other change to a document or its configuration without the writer's choosing it.
- **Text from an entry is the pack author's.** Its `readme`, `description`, `doc`s and examples are shown as Markdown with raw HTML as the spec treats it (spec §2.3), and a demo is rendered as any document, its components in the sandbox at the level the client's host gives the pack.
- **Unreachable.** A client that can't read the index works without it: it MAY use what it kept, and says nothing is listed when it has nothing.
