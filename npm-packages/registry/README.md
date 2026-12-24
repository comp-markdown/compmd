<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/comp-markdown/compmd/main/branding/compmd-dark.svg">
  <img src="https://raw.githubusercontent.com/comp-markdown/compmd/main/branding/compmd-light.svg" alt="CompMD" width="200">
</picture>

# @compmd/registry

Packs for [CompMD](https://compmd.dev/) documents from an npm registry. A document imports `@kit/mermaid@1` and the host has never heard of it: `resolvePacks` asks the processor which packs are missing, resolves each range as the processor does, applies the host's policy before anything is downloaded, checks each tarball against the integrity its registry publishes, and gives back the request with the packs in it. It does what [*CompMD packs on a registry*](https://compmd.dev/spec/#registry) (sections 3 to 5) says a host does; the design is [resolving registry packs](https://github.com/comp-markdown/compmd/blob/main/docs/resolving-registry-packs.md), and for library packs [sharing library packs](https://github.com/comp-markdown/compmd/blob/main/docs/sharing-library-packs.md).

**Website:** [compmd.dev](https://compmd.dev/), with the spec and a playground to try CompMD in.

```sh
npm install @compmd/registry @compmd/processor
```

It implements version **1.2** of the [CompMD specification](https://compmd.dev/spec/) and its companion on registries, which are versioned on their own, and shares its version with the other `@compmd/` packages ([how releases work](https://github.com/comp-markdown/compmd/blob/main/docs/releases.md)).

**Versions:**
- **1.1.0:** on the processor's 1.1.0 and the spec's version 1.1; nothing else changed.
- **1.2.0:** on the processor's 1.2.0; nothing else changed.
- **1.2.1:** nothing changed; released with `compmd-lsp` 1.2.1, whose Windows binaries start without the Visual C++ runtime.
- **1.3.0:** the spec's version 1.2, whose changes are the processor's and the renderer's; nothing else changed.
- **1.4.0:** a listed pack's demo with its files that aren't text (a PDF its file params name): `readDemo` gives a `Demo`, its `binary` files beside its text `files` and each file's media type as the index served it (`types`), and refuses a demo document that isn't text; `demoFiles(demo)` gives a host's document folder its files, of their types (`@compmd/sandbox`'s `files`), so a use's file param reads the demo's own file, not one beside the page.
- **1.5.0:** nothing changed; released with `@compmd/render` 1.5.0, whose zoomed box no longer stops a wheel's scroll short in WebKit, and `compmd-lsp` 1.5.0, which asks nothing about npm.
- **1.6.0:** nothing changed; released with `compmd-lsp` 1.6.0, whose preview follows links between documents and can be opened over SSH.
- **1.0.0:** on the processor's 1.0.0 and the spec's version 1.0; nothing else changed. From 1.0.0, a 1.x release only adds to what *Stable surface* names ([what 1.0 promises](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)).
- **0.20.0:** on the processor's 0.20.0; nothing else changed.
- **0.19.0:** on the processor's 0.19.0; nothing else changed.
- **0.18.0:** a pack's kinds of one component on one card (the registry companion's `compmd.cards`): `cardsOf` and `cardsOfListed` give a card's `also`, the components the pack's `cards` puts on it, which get no card of their own, their keywords among the card's.
- **0.17.0:** a pack's category is a label of its own choosing (the registry companion, *A registry pack*): `isCategory(value)`, a label's form, lowercase words joined by `-`; `categoryOf(manifest)` gives the label, `other` only for a value not of that form; `KNOWN_CATEGORIES`, the labels a list shows first, in order, `compareCategories` that order, any other by name, then `other`, and `categoryHeading(category)`, a label as a heading. `groupListed` groups by any label. They replace `PACK_CATEGORIES`, `PackCategory`, `isPackCategory`, `PACK_CATEGORY_LABELS`, `CARD_GROUPS` and `cardGroupLabel`. `cardsOf` reads a component's `parent`, `category` and `keywords` from its signature (spec §7.3; `Listing`). A pack's npm downloads, which CompMD's own index gives in `packs.json` (`ListedPack.downloads`, `Downloads`): `cardsOf(entry, downloads)` puts the pack's weekly count on each card, and `sortCards(cards, filter, order)` lists them most downloaded first, or by name (`CardOrder`). `cardsOfListed(listed)` gives a pack's cards from `packs.json`'s `componentSummaries` (`ComponentSummary`), with no entry read; an entry's `previews`, a picture per component, which its card shows before its pack's. A pack's functions (spec §7.9): `Entry.functions` (`EntryFunction`, `FunctionParam`, `FunctionType`), `packs.json`'s `functions` and `functionSummaries` (`FunctionSummary`); one card for a pack's functions, named by their namespace (`ComponentCard.functions`), which a filter finds by their names, as `groupListed` finds a pack; `namespaceOf(pack)`, `writtenType` and `writtenCall` (`qrCode.wifiEscape(text: string) → string`); `importYaml` takes the functions to import too, and writes `names` only when it takes a component. Breaking: types are named for what their data is: `Listed` is `ListedPack`, and `resolvePacks` gives a `ResolvedRequest`, which was `Resolved`.
- **0.16.0:** a list of components, a card each whatever pack gives it (*A pack index*, below): `cardsOf(entry)` (`ComponentCard`), and `groupCards(cards, filter)` with `CARD_GROUPS` and `cardGroupLabel`, as the website's Components page shows them.
- **0.15.0:** under the Apache License 2.0 from this version (MIT before). A pack's category (the registry companion, *A registry pack*): `PACK_CATEGORIES`, the eight a pack's `compmd` object may give, in the order a list shows them (`PackCategory`); `isPackCategory(value)`; and `categoryOf(manifest)`, the category a `package.json` gives, `other` for a value the companion doesn't name, `undefined` for none; `PACK_CATEGORY_LABELS`, each one's heading. A pack index read (the companion, section 6): `PACK_INDEX`, CompMD's; `readLists`, `newestVersion`, `readEntry` and `readDemo`; `groupListed(packs, filter)`, the packs a filter keeps by category; `importYaml(name, version, components)`, the frontmatter that imports them; and the checks a client makes before putting an entry's names and paths in a URL (*A pack index*, below).
- **0.14.0:** the release's version; nothing else changed.
- **0.13.0:** the release's version; nothing else changed.
- **0.12.0:** the rules are `compmd-host`'s, as WebAssembly from `@compmd/host` (a new dependency): choosing a version, the policy before any download, a tarball's checks and its reading, and npm's metadata, one implementation for every host ([the registry rules](https://github.com/comp-markdown/compmd/blob/main/docs/registry-rules.md)). The API is the same; `resolvePacks` loads the module by itself, in Node and in a page.
- **0.11.0:** `PackCache` keeps a release's files by its `ReleaseId` (pack, version and integrity), no longer by integrity alone: `files(release)`, `keep(release, files)`, `binaryFiles(release)`, `keepBinary(release, files)`; `releaseKey(release)` makes a key of it for a cache's own. `defaultCache` uses a new Cache Storage cache, `compmd-registry-v2`. A pinned import whose files are kept is held to the policy (`deny`, the size cap) as a download is. A tarball's intake is bounded at each step: the download and its gunzip are read up to `maxPackSize`, its files may take no more than the unpacked size its registry declares, and a tar entry's size must be a whole number. `Registry.tarball(version, maxBytes)` takes the most bytes to read. A tarball is fetched only from its registry's origin, so the registry's headers go nowhere else and the proxy fetches no other address. Breaking: `Resolved.images` is `files`, and gives a fetched pack's fonts' files (woff2, woff, ttf, otf) as well as its images, so a font a fetched pack exports loads; before, it showed its fallback. Pass it to the sandbox's `packFiles`. The registry proxy's `toNodeListener` survives a bad request (a `Host` it can't read, `TRACE`, a stream that fails) and answers it.
- **0.10.0:** `images(place)`, a fetched pack's image, checked, as a `Blob` of its type, by the place the expanded tree names it by, for the sandbox's `packImages`; no other file of a pack is given. A `PackCache` may keep the files of a pack that aren't text (`binaryFiles`, `keepBinary`), as `memoryCache` and `defaultCache` now do; a cache without them keeps text only, and its packs have no images.
- **0.4.0:** `timeout`, after which `resolvePacks` stops waiting for a pack and lists it in `problems`, for a host that renders with its packs pending meanwhile.
- **0.2.0:** the first version.

```ts
import { init, process } from "@compmd/processor";
import { defaultCache, NpmRegistry, resolvePacks } from "@compmd/registry";

await init(); // the processor's module, once
const registries = { "*": new NpmRegistry({ url: "/compmd/registry/" }) }; // the host's proxy
const { request: ready, modules, problems } = await resolvePacks(request, { registries, cache: defaultCache() });
const { expanded, diagnostics } = process(ready);
```

- **`resolvePacks(request, options)`** gives `request` with the fetched releases added to `packs`, and the packs the size cap refuses added to `policy.refused`, so the processor says why (F026). It loops on the processor's `sources(request).packs`, one round per level of the pack tree, until nothing is missing or nothing more can be got. What it couldn't fetch (a registry that didn't answer) is in `problems`, for the host's logs; what the document sees is always the processor's diagnostics.
- **Rendering meanwhile.** A host that renders before its packs arrive names those it is getting in the request's `pending` (`sources(request).packs`, spec §6.4): their uses show as loading, with no F026. `resolvePacks` stops waiting for a pack after `timeout` (30 s when the host sets none) and lists it in `problems`; processed again without it pending, the document says F026. The processor never gives up on a pending pack itself.
- **`modules(place)`** gives a built module's checked text as `{ code: Blob }`, by the place the processor gives it with a host component (`{ pack, version, path }`), for the sandbox.
- **`files(place)`** gives a file a frame may load of a fetched pack, checked, as a `Blob` of its type: an image, or a font's file (woff2, woff, ttf, otf), by the place the expanded tree and its fonts name it by (`@acme/kit@1.4.2/icons/star.svg`, spec §12.3, §9.4), for the sandbox's `packFiles`, which shows it in the page and in a page frame. No other file is given: a page or a script opened from a `blob:` URL would run with the host's page's origin.
- **Versions** are picked with the processor's own `newestMatching`, so the release added is the one the processor takes.
- **Library packs** the packs name in `peerDependencies` are listed by the processor too (`library: true`), and fetched as packs are. For each, the version fetched is the newest that every range asked for it in the resolve matches, as the processor chooses one version per document; a version two imports resolve to at once is downloaded once.
- **The policy, before any download:** a pack the policy refuses, or isn't allowed to import, is never asked for. A denied version is added with no files, and the processor gives F026 with the host's reason. A version over the size cap (`maxPackSize`, 10 MB when the host sets none), or whose metadata doesn't say its unpacked size, isn't fetched.
- **Every tarball is checked** against `dist.integrity` (SHA-512), and against the import's pinned `integrity`. One that doesn't match is added as `broken`, and the processor gives F035. `package.json` is the tarball's, never the metadata's. A release keeps the tarball's text files under `package/`; links, binary files and paths that would leave the package are dropped.
- **Every tarball is bounded:** fetched only from its registry's origin, downloaded and gunzipped up to the size cap, and read as a tar whose entries' sizes are whole numbers and whose files take no more than the unpacked size its registry declares. One that isn't is in `problems`, with what refused it, and the processor gives F026.

## A pack index

A pack index ([the companion, section 6](https://compmd.dev/spec/#registry); [the design](https://github.com/comp-markdown/compmd/blob/main/docs/pack-index.md)) describes listed packs as JSON files under one root, `PACK_INDEX` for CompMD's own. Each function takes the root and a `fetch`, so a page reads it from the reader's browser:

```ts
import { demoFiles, groupListed, importYaml, PACK_INDEX, readDemo, readEntry, readLists } from "@compmd/registry";

const packs = await readLists(PACK_INDEX, fetch);                    // packs.json
const groups = groupListed(packs, "chart");                         // by category, filtered
const entry = await readEntry(PACK_INDEX, "@comp-markdown/chart", packs[0].versions[0], fetch);
const demo = await readDemo(PACK_INDEX, entry, fetch);              // { path, files, binary }, the demo's own first
sandbox.open(container, { components, files: demoFiles(demo) });    // its uses' file params read the demo's files
importYaml(entry.name, entry.version, entry.components.map((c) => c.name));
```

A list of components, a card each whatever pack gives it: `cardsOf(entry)` gives an entry's (`ComponentCard`: its name, the first line of its `doc`, its pack, its group, its own category else its pack's, its picture, its own from the entry's `previews` else its pack's, its keywords, `parts`, the components meaningful only inside it, and `also`, the kinds of it its pack's `cards` puts on its card, their keywords among its own: neither gets a card of its own), and `groupCards(cards, filter)` groups those a filter keeps, the known categories in `KNOWN_CATEGORIES`' order, then any other by name, then `other`, each group's by name; `categoryHeading(category)` heads one. A component's `parent`, `category` and `keywords` come from its signature (spec §7.3; `Listing`), or, in the entries CompMD's own index wrote for the built-ins before signatures gave them, from the entry's component.

`isListedName`, `isListedVersion` and `inPack` check what an address or an entry gives before it goes in a URL. The website's Components page, the playground's `?pack=` and the Developer Tools' Packs tab read the index with these.

## Registries

`new NpmRegistry({ url, fetch?, headers? })` speaks npm's protocol at any URL: npm's own, a mirror, a private registry, a proxy. Registries go by scope, as `.npmrc` has them: `{ "@kit": kit, "*": npm }`. A pack whose scope has none, with no `*`, isn't fetched. `Registry` is the interface, for a host's own: `versions(name)` and `tarball(version, maxBytes)`, which reads no more than `maxBytes`; the resolver checks and unpacks.

## Who fetches

`fetch` in the options is the host's word (companion, section 4). Every request goes without credentials and carries only a pack's name and version.

- **`host`, the default:** in a browser, every registry and tarball must be on the page's own origin: the host's proxy or cache, so the registry learns nothing about who reads which document. A registry on another origin is an error. On a server, any URL is fine.
- **`direct`:** the reader's browser fetches from the registries the host names, as a static site with no server must. The registry then learns the reader's address and the names of the packs a document imports, never the document. **Tell your readers**, for example on an *About* page.

```ts
const registries = { "*": new NpmRegistry({ url: "https://registry.npmjs.org/" }) };
await resolvePacks(request, { registries, fetch: "direct" });
```

## The proxy

`registryProxy({ registries, base })` is a fetch handler: `GET <base><name>` gives a pack's short metadata, with each tarball's URL rewritten to the proxy's own, and `GET <base>-/tarball/<name>/<version>` streams that tarball. It answers nothing else, passes on nothing the reader sent, and caches nothing itself: put an HTTP cache or CDN in front. A private registry's token goes in its `NpmRegistry`'s `headers`, on the server.

```ts
// A worker:
export default { fetch: registryProxy({ registries: { "*": new NpmRegistry({ url: "https://registry.npmjs.org/" }) }, base: "/compmd/registry/" }) };

// Node:
import { createServer } from "node:http";
import { toNodeListener } from "@compmd/registry/node";
createServer(toNodeListener(registryProxy({ registries, base: "/compmd/registry/" }))).listen(8080);
```

## The cache

`defaultCache()` keeps what was fetched in memory for the page's life and in Cache Storage across visits and offline, and only in memory where the page has no Cache Storage (an opaque origin, a private window). A release's files are kept by its pack, version and integrity, which never change, so one pack's files are never given as another's, whatever integrity an import pins; a pack's versions list for its registry's `max-age`, and a stale one is used when the registry can't be reached. An import with an exact version and an `integrity` whose files are kept for that pack fetches nothing, and the policy (`deny`, the size cap) holds for it as for a download. `memoryCache()` is memory only; `PackCache` is the interface, for a host's own (one on its server, behind its proxy).

## Commands

```sh
pnpm install         # in the repository root
pnpm build           # ESM and types into dist/
pnpm test            # unit tests in Node against a local registry, and browser tests in Chrome and WebKit
pnpm lint            # eslint and the type check
```

The browser tests drive the installed Chrome and Playwright's WebKit (`pnpm exec playwright install webkit`). The tests' tarballs are written by `pnpm pack` from the packs in `test/fixtures/packs/`: after changing one, `pnpm --dir test/fixtures/packs/<pack> pack --pack-destination test/fixtures/tarballs`.

## Stable surface

What this package keeps from one minor version to the next ([compatibility](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)): the entry points below, and the functions and types each exports, as its type declarations list them. Anything else, its files outside `exports` included, is internal.

- `@compmd/registry`: `resolvePacks`, the registries, the proxy, the caches, and the functions that read a pack index.
- `@compmd/registry/node`: `toNodeListener`, a fetch handler such as the proxy served by Node's `http`.

## License

[Apache 2.0](https://github.com/comp-markdown/compmd/blob/main/LICENSE-CODE). Copyright © 2026 Hakan Serce.
