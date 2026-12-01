# The CompMD pack index

**Status: proposed (2026-12-01, CMD-499).** One place that lists every CompMD pack people can use: the built-ins, CompMD's
own packs and anyone else's, each with what it is, its components' signatures and docs, its examples and its demo, all
generated from the pack itself. The website's Components section, the editors (through the language server), the
Developer Tools and any other application read it. It replaces the Components section's first design
([website/docs/components.md](../website/docs/components.md)), which listed only `compmd-packs/`.

## Terms

- **The index**: static JSON files, served over HTTPS, that describe packs. It holds no pack's code: packs stay npm
  packages, fetched from npm as the registry companion says.
- **The listing**: the reviewed list of the packs the index describes, a file in a git repository. A pack is *listed*
  once a pull request adding its name is merged.
- **An entry**: what the index says of one version of one pack, generated from that version's files and never changed
  after, as the version itself never changes on npm.
- **The builder**: the job that reads the listing, finds each listed pack's versions on npm, and writes an entry for each
  version that has none yet.

## Decisions

Settled with the user on 2026-12-01: 1 to 7. Proposed here, for review: 8 to 14.

1. **An index over npm, not a registry.** Packs are published to npm and fetched from it, as now; the index only
   describes them. CompMD stores and serves no one's code, runs no accounts, and the registry companion doesn't change
   for hosts.

2. **A pack gets in by a pull request** that adds its name to the listing. A maintainer reviews it (decision 10); once it
   is merged, the builder writes the pack's entries, and every later version's, on its own. An author never has to come
   back for a new version.

3. **The format is a companion spec**, *The CompMD pack index* (`spec/compmd-index-v1.md`), so another tool can read any
   index, and another organization can run one. CompMD's own index is one index among those possible.

4. **Every version has its entry**, built once. A tool shows the entry of the version a document's import names (the
   newest in its range), so a document importing `@kit/charts@1` sees 1.x's params after 2.0 is out.

5. **The builder runs no pack code.** It reads a pack's files and processes its documents, as a processor does to
   validate them: signatures, docs and examples are what the documents say. An example's picture, or a live demo, is
   drawn by the client that shows it, in its own strict sandbox, as the website and the Developer Tools draw any
   document.

6. **The built-ins are entries too:** `@compmd/core` (the processor's own components: `box`, `row`, `grid`, `if`, `each`,
   the inputs, …) and `@compmd/basics` (`tabs`, `tab`, `foldable`, `steps`), marked built in, with the processor's
   version as theirs. So every component a writer can name is documented in one place.

7. **Editors suggest, never import by themselves.** When a document uses a name nothing gives it (`:: chart`, F002), the
   language server offers the listed packs that give it, as a completion and a quick fix ("Import `chart` from
   `@comp-markdown/chart`"), with the entry's docs on hover. The writer chooses. The index is fetched over HTTPS and
   cached; offline, the cache is used. It is one more source of the language server's **known packs**
   ([the language server](language-server.md), decision 7), a `Packs::known` like the others: the suggested scopes
   stay, for a team's own or private packs (`editor.suggest`), and `compmd.packs.network: false` turns the index off
   with the rest. For a listed pack the index replaces the npm search and the fetch of each latest release that a
   suggested scope needs today, so `@comp-markdown` is no longer a suggested scope by default: its packs are listed.

8. **The files, under one root URL** (`https://index.compmd.dev/v1/` for CompMD's own, decision 13):

   | File | What |
   |---|---|
   | `packs.json` | every listed pack: its name, whether it is built in, its category, its newest version's one-line summary and component names, its versions, newest first. What a client loads first: about 1 KB a pack. |
   | `names.json` | each component name to the packs that give it, newest version's: what the language server looks a name up in |
   | `packs/<scope>/<name>/<version>.json` | the entry of one version (decision 9) |
   | `packs/<scope>/<name>/<version>/<path>` | the demo's files (decision 11) |

   A client reads `packs.json` once, then an entry when it shows that pack. Files never change once written but
   `packs.json` and `names.json`, which the builder rewrites when the listing or a version changes.

9. **An entry** holds, for one version:
   - from npm: `name`, `version`, `integrity` (the tarball's, as npm publishes it), `published` (its time), and the
     unpacked size;
   - from its `package.json`: `description`, `license`, `repository`, `homepage`, `keywords`, `category`
     (`compmd.category`), `languages` (`compmd.languages`) and `peerDependencies`;
   - from its document, processed: each exported component's `name`, `signature` (as the parse tree writes one, spec
     §12.3: `params`, `slots`, `doc`, `examples`, `renders`, `print`), and `kind`: `compmd` (no code), `code` (a
     host-language component, its language), or `host` (one the host implements); and the fonts it exports;
   - its README, as Markdown;
   - its demo, when it names one (decision 11);
   - `builtIn: true` for `@compmd/core` and `@compmd/basics`, which have no npm fields.

10. **What a reviewer checks before listing a pack**: it is on npm with the `compmd` field and the `compmd-pack` keyword
    (the registry companion); its newest version builds an entry with no error (its document processes without an F
    diagnostic, as `compmd-pack build`'s check); its licence is an SPDX licence; its name and README don't pass it off
    as another's pack; and nothing in it is plainly malicious. Listing says the pack is a pack and is described
    truthfully; it says nothing of its code's quality, and grants no trust: a host runs it at the level its
    configuration gives, strict by default.

11. **A pack names its demo** in the registry companion's `compmd` object, `"demo": "demo.comp.md"`: a document of the
    pack, with the files it reads (data, documents it imports) beside it. The builder copies the demo and those files
    into the index (they are data and documents, not code), so a client can show it with the pack fetched from npm, and
    a playground can open it. A pack without one has examples only (its signatures' `examples`).

12. **Removal.** A listed pack leaves the listing by a pull request: its author's request, or a maintainer's for a pack
    that is broken, deprecated on npm, or harmful. Its entries stay, marked `withdrawn` with the reason, so a link or a
    cached copy doesn't silently change meaning; `packs.json` and `names.json` leave it out, so no tool suggests it. A
    version npm unpublishes or deprecates gets the same mark.

13. **CompMD's index lives in a repository of its own**, `comp-markdown/pack-index`: the listing (`listing.json`, each
    pack's name and the pull request that added it), and the builder's scheduled workflow, which writes the files and
    publishes them to GitHub Pages at `index.compmd.dev`. A contributor's pull request touches only the listing, never
    this repository, and the index updates without a site release.

14. **The builder is a package of this repository, `@compmd/index`**, with the index's types and a reader for clients.
    It uses `@compmd/registry` to find versions and fetch tarballs (checked against their integrity and the host's size
    cap, as a host's), and the processor to read documents. The language server reads the index with its own small
    client in Rust, on `ureq`, as it fetches registry packs.

## Its clients

- **The website's Components section** (CMD-12, rebuilt on this): its list from `packs.json`, grouped by category; a
  page per pack from its newest entry, with its components' params and docs, its README, and its demo drawn live in the
  strict sandbox with the pack fetched from npm; Try it opens the demo in the playground. Built at the site's build from
  the index as it is then.
- **The language server**: the index as a known-pack source (decision 7), for completion, auto-import and quick fixes
  for names nothing gives; hover docs for any listed component, from the entry of the version imported; a
  `compmd.packs.index` setting (the root URL), off with `compmd.packs.network: false`.
- **The Developer Tools and the playground**: a list of packs to browse, each with its demo to open.
- **Anyone's tool**: the companion spec says what the files hold.

## Gaps

What this design doesn't settle yet, for the review:

- **G1. Hosting:** a subdomain of its own (`index.compmd.dev`, decision 13), or a folder of the website (`compmd.dev/index/`), which would tie its updates to the site's deploys.
- **G2. `compmd.demo`** (decision 11) is a change to the registry companion, as `compmd.category` was.
- **G3. The builder's schedule:** hourly, or on a webhook from npm (which needs a server).
- **G4. Pictures:** none in the index (decision 5). The website takes its own at its build, in its sandbox; another client would draw the demo itself.
- **G5. Moderation load:** who reviews listing pull requests besides the maintainer, and in what time.

## Tasks it leads to

The companion spec (with `compmd.demo`), `@compmd/index` (types, builder, reader), the `pack-index` repository and its
workflow, the built-ins' entries, the language server's client, the Components section on the index (CMD-12), and the
Developer Tools' list. Each is a task once this design is accepted.
