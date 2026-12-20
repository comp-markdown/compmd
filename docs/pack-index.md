# The CompMD pack index

**Status: accepted (2026-12-01, CMD-499, CR-254).** One place that lists every CompMD pack people can use: the built-ins, CompMD's
own packs and anyone else's, each with what it is, its components' signatures and docs, its examples and its demo, all
generated from the pack itself. The website's Components section, the editors (through the language server), the
Developer Tools and any other application read it. It replaces the Components section's first design (CR-252, removed
with CMD-12), which listed only `compmd-packs/`.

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

Settled with the user on 2026-12-01, all of them: 1 to 7, 10, 11, 13, 14, 15 and 17 in the conversation and its review,
and 8, 9, 12 and 16 as proposed, with the design's approval.

1. **An index over npm, not a registry.** Packs are published to npm and fetched from it, as now; the index only
   describes them. CompMD stores and serves no one's code, runs no accounts, and the registry companion doesn't change
   for hosts.

2. **A pack gets in by a pull request** that adds its name to the listing. A maintainer reviews it (decision 10); once it
   is merged, the builder writes the pack's entries, and every later version's, on its own. An author never has to come
   back for a new version.

3. **The format is in a companion spec**, section 6 of *CompMD packs on a registry* (`spec/compmd-registry-v1.md`; at first a companion of its own, merged into it at the user's word in CR-256, 2026-12-01, since every reader of the index also reads the registry rules), so another tool can read any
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
   | `packs.json` | every listed pack: its name, whether it is built in, its category, its newest version's one-line summary, component names and picture's path, its versions, newest first. What a client loads first: about 1 KB a pack. |
   | `names.json` | each component name to the packs that give it, newest version's: what the language server looks a name up in |
   | `packs/<scope>/<name>/<version>.json` | the entry of one version (decision 9) |
   | `packs/<scope>/<name>/<version>/<path>` | the demo's files and the picture (decision 11) |

   A client reads `packs.json` once, then an entry when it shows that pack. Files never change once written but
   `packs.json` and `names.json`, which the builder rewrites when the listing or a version changes.

   An index with nothing listed still has both lists, with no items: `packs` is `[]` and `names` is `{}`. The root
   itself has a short page, `index.html`, for a person who opens it: what it is, and links to the two lists, the
   format and the index's page at `/`. No client reads it; each version of the format has its own.
   `cargo make init-compmd-index <N>` starts version N so: its root in `compmd-index/site/vN/`, with the page and the
   empty lists, never over files already there.

9. **An entry** holds, for one version:
   - from npm: `name`, `version`, `integrity` (the tarball's, as npm publishes it), `published` (its time), and the
     unpacked size;
   - from its `package.json`: `description`, `license`, `repository`, `homepage`, `keywords`, `category`
     (`compmd.category`), `languages` (`compmd.languages`), `spec` (`compmd.spec`, `1.0` when it names none) and
     `peerDependencies`;
   - from its document, processed: each exported component's `name`, `signature` (as the parse tree writes one, spec
     §12.3: `params`, `slots`, `doc`, `examples`, `renders`, `print`), and `kind`: `compmd` (no code), `code` (a
     host-language component, its language), or `host` (one the host implements); and the fonts it exports;
   - its README, as Markdown;
   - its demo and its picture, when it names them (decision 11);
   - `builtIn: true` for `@compmd/core` and `@compmd/basics`, which have no npm fields.

10. **A listing pull request is checked by the workflow first, then by the maintainer** (decided by the user,
    2026-12-01: the maintainer reviews alone for now, so the workflow does what it can before they look). Listing says
    the pack is a pack and is described truthfully; it says nothing of its code's quality, and grants no trust: a host
    runs it at the level its configuration gives, strict by default.
    - **The pull request's workflow checks**, and posts its findings as one comment on the pull request, updated at each
      push, with a check that fails on any error:
      - the change only adds or removes names in `listing.json`, in its format, keeping it sorted;
      - each added pack is on npm, isn't listed already, and has the `compmd` field and the `compmd-pack` keyword (the
        registry companion);
      - its newest version builds an entry with no error, by the builder itself, run on that pack alone (decision 16):
        its tarball matches its integrity and is within the size cap, and its document processes without an F
        diagnostic. The comment shows what the entry would say: its components, their params, its category;
      - its licence is an SPDX licence;
      - it names a picture, an image within the limits (decision 11), and its demo, when named, processes without an F
        diagnostic with the pack;
      - its name isn't close to a listed pack's, by spelling (an edit distance of one or two) or by scope (`@comp-markdown`
        and `@compmd` are CompMD's): such a name is flagged for the maintainer, not refused.
    - **The maintainer then checks** what a workflow can't: that the picture is appropriate, that the README and the picture describe the pack truthfully
      and don't pass it off as another's, and that nothing in it is plainly malicious; and merges, or asks for changes.

11. **A pack names its demo** in the registry companion's `compmd` object, `"demo": "demo.comp.md"`. A demo is a
    CompMD document in the pack that shows its components off, each use with its source: what every pack of
    `compmd-packs/` has today as `demo.comp.md`, and what `create-pack` writes for a new one. Nothing in the spec says a
    pack has one or where it is, so the builder couldn't find another author's; the field names it, as `compmd.document`
    names the pack's document. It is the demo with the files it reads (data, documents it imports) beside it, and the
    files its uses' file params name, which the host reads when it renders and processing never loads (changed
    2026-12-20, CMD-811: Excalidraw's, embed-pdf's, embed-file's and guitar-tab's demos opened without them). Those may
    be binary, a PDF; the page drawing a demo gives its uses the demo's own files, not files beside the page.

    **A pack names a picture of itself too**, `"preview": "preview.png"` (decided by the user, 2026-12-01, as VS
    Code's `icon`, Grafana's `screenshots` and Raycast's `metadata/` ship theirs in the package): an image file of the
    pack, PNG, WebP or JPEG, at most 200 KB, shown at 16:9. It is versioned with the pack, so it shows the version it
    describes and changes when the author publishes, without coming back to the index; the reviewer sees it at listing,
    with the rest. The builder copies it into the entry (an image, not code), checking its type and size.

    **Without an appropriate picture a pack isn't eligible for this index** (decided by the user, 2026-12-08, after five
    of CompMD's own packs were listed with none): every listed pack, CompMD's and anyone else's. The registry companion
    keeps `compmd.preview` optional, as it is for npm and for any other index; the requirement is this index's.
    - `compmd-pack build` (and so `test` and `dev`) warns when a pack names no picture, saying the index won't list it,
      and still builds.
    - The gate is the index's repository: a listing pull request fails its check when the pack's newest version names
      no picture or names one outside the limits (decision 10), and the build on `main` fails while a listed pack has
      none. A later version that names none, or one that fails, gets no entry, with a line in the report: the index
      goes on showing the version before it.
    - *Appropriate* is the maintainer's to judge at listing: a picture of the pack's own components, drawn, as
      `take-previews.ts` takes CompMD's. A pack of several components may name one for each too,
    `"previews": {"timeline": "previews/timeline.png"}` (decided in CR-284), which a list of components shows on that
    component's card, under the same rules. A pack whose components are kinds of one may share that one's card,
    `"cards": {"qr-code": ["qr-wifi", "qr-event"]}` (decided by the user, 2026-12-07, CMD-624): a list of components
    names them on its card, as *Also*, and gives them none of their own, so qr-code's eight components are one card. A
    field of the pack's, not a signature key: spec §7.3's `parent` would also mean "used only inside", W129 elsewhere.
    The builder copies the demo and those files
    into the index (they are data and documents, not code), so a client can show it with the pack fetched from npm, and
    a playground can open it. A pack without one has examples only (its signatures' `examples`).

12. **Removal.** A listed pack leaves the listing by a pull request: its author's request, or a maintainer's for a pack
    that is broken, deprecated on npm, or harmful. Its entries stay, marked `withdrawn` with the reason, so a link or a
    cached copy doesn't silently change meaning; `packs.json` and `names.json` leave it out, so no tool suggests it. A
    version npm unpublishes or deprecates gets the same mark.

13. **CompMD's index lives in a repository of its own**, `comp-markdown/index` (decided by the user, 2026-12-01): the
    listing (`listing.json`, each pack's name and the pull request that added it), its README (how to list a pack, and
    what a reviewer checks), and the builder's scheduled workflow, which writes the files and publishes them to that
    repository's GitHub Pages, at the subdomain `index.compmd.dev`. A contributor's pull request touches only the
    listing, never this repository, and the index updates without a site release.

15. **`index.compmd.dev` serves data; `compmd.dev/components/` serves pages for people** (decided by the user,
    2026-12-01):

    | | `index.compmd.dev` | `compmd.dev/components/` |
    |---|---|---|
    | For | tools: the language server, the Developer Tools, the website's build, anyone's | readers choosing a component |
    | What | the index's files only (decision 8): `/v1/packs.json`, `/v1/names.json`, each entry, each demo's files; at `/`, a short page saying what the index is, linking to the format and to how to list a pack | the list of packs by category, and a page per pack: its components' params and docs, its README, its demo drawn live, Try it in the playground, how to import it |
    | Made by | the index's workflow, from the listing and npm | the reader's browser, from the index, each time the page opens (decided by the user, 2026-12-01) |
    | Updates | when the builder runs (G3) | as soon as the index does: the site isn't built again for a new pack or version |
    | Served with | `Access-Control-Allow-Origin: *`, as GitHub Pages serves every file, so a page or an editor anywhere can read it | the site's own static files: one page, its script and its styles |

    So there is one source of what a pack is, the entry, and two readers of it: tools, which read the JSON, and people,
    who read the page the site's script makes from it. Nothing about a pack is written for the site by hand. A pack's
    page links to its entry, and the index's root page links to the site's list.

16. **The builder's input and output.** One run of the builder is a function of what it reads, so two runs on the same
    input write the same files:

    | In | From |
    |---|---|
    | The listing: each listed pack's name, and each withdrawn one's with its reason | `listing.json`, in the index repository |
    | The index as published: which entries exist already | the files the last run published (the Pages branch) |
    | Each listed pack's versions on npm: each version's tarball URL, `integrity`, publish time, and whether it is deprecated or unpublished | the registry's metadata for the pack (`@compmd/registry`) |
    | Each version that has no entry yet: its files | its tarball, checked against its `integrity` and the size cap (10 MB unpacked, as a host's default), then unpacked |
    | The built-ins: `@compmd/core`'s and `@compmd/basics`' documents, and the processor's version | the published `@compmd/processor` the script depends on |

    | Out | When |
    |---|---|
    | `packs/<scope>/<name>/<version>.json`, the entry, and the demo's files beside it | once, for each version without an entry; never written again but to add `withdrawn`, or by a run by hand whose `rebuild` input names it, an entry an older builder got wrong (added 2026-12-20, CMD-811) |
    | `packs.json` and `names.json`, rewritten | every run: from all entries, the listing and npm's deprecations |
    | The built-ins' entries | when the processor's version is new |
    | A report: each version it couldn't build, and why (a tarball that doesn't match its integrity, a pack over the cap, a document with an F diagnostic, no `compmd` field) | every run, as the workflow's summary; such a version has no entry and is tried again at the next run, so a fix to the builder reaches it |

    It runs no pack code (decision 5), writes nothing but the index's files, and reads nothing but npm and its own repository.

17. **The Components page is rendered in the browser** (decided by the user, 2026-12-01). `compmd.dev/components/` is
    one static page, the site's header and footer around an empty main, built with the site; its script reads the index
    and draws what the address names:
    - `/components/`, the list: `packs.json` alone, a card per component from each pack's `componentSummaries`
      (decided in CR-284 and CMD-530; a pack listed before them, from its newest entry), grouped by category, each
      card the component's picture, else its pack's (decision 11), name, summary, parts and the kinds on its card; a component with no
      picture has a card of words alone. The list draws no demo;
    - `/components/?pack=@scope/name`, a pack's page: its newest entry, or `&version=` for another, with its
      components' params and docs and its README rendered by the processor (`plainHtml`, as the site renders Markdown),
      how to import it, and its demo drawn live in the strict sandbox with the pack fetched from npm, as the
      playground fetches one. Try it opens the same demo in the playground. A query, not a path, since GitHub Pages
      serves only files: every address is the one page.
    - Until the index answers, the page says it is loading; without the script, or when the index can't be reached, it
      says so and links to `index.compmd.dev`. The site's own search doesn't list packs (its index is built with the
      site); the page has a filter of its own over `packs.json`.
    - The site's checks open it against a copy of the index served from the test (a fixture), so they never depend on
      the live index.

14. **No backend: the builder is a script that GitHub Actions runs** (decided by the user, 2026-12-01). It is a
    Node script in `comp-markdown/index`, beside the listing, run by that repository's workflow: on a schedule (hourly),
    when a change to the listing is merged, and by hand. It writes the index's files and publishes them to the
    repository's GitHub Pages, as static files (decision 16 has what it reads and writes). There is no server, database
    or account anywhere: GitHub runs the script and serves what it wrote. It uses the published `@compmd/registry` to
    find versions and fetch tarballs (checked against their integrity and the size cap, as a host's), and the published
    `@compmd/processor` to read documents; the processor version it depends on is the built-ins' (decision 6). Nothing
    new goes in this repository: the companion spec defines the format, the website's page reads the JSON itself, and
    the language server reads it with its own small client in Rust, on `ureq`, as it fetches registry packs.

## Its clients

- **The website's Components section** (CMD-12, rebuilt on this): its list from `packs.json`, grouped by category; a
  page per pack from its newest entry, with its components' params and docs, its README, and its demo drawn live in the
  strict sandbox with the pack fetched from npm; Try it opens the demo in the playground. Rendered in the reader's
  browser from the index (decision 17).
- **The language server**: the index as a known-pack source (decision 7), for completion, auto-import and quick fixes
  for names nothing gives; hover docs for any listed component, from the entry of the version imported; a
  `compmd.packs.index` setting (the root URL), off with `compmd.packs.network: false`.
- **The Developer Tools and the playground**: a list of packs to browse, each with its demo to open.
- **Anyone's tool**: the companion spec says what the files hold.

## Gaps

What this design doesn't settle yet, for the review:

- **G1. Hosting:** settled, `comp-markdown/index` at `index.compmd.dev` (decisions 13 and 15); the site needs no deploy when the index changes (decision 17).
- **G2. `compmd.demo` and `compmd.preview`:** settled, the fields (decision 11), changes to the registry companion as `compmd.category` was; their wording goes with the companion spec's task.
- **G3. The builder's schedule:** settled, hourly and when the listing changes, in GitHub Actions (decision 14). A webhook from npm would need a server, which there isn't, so a new version shows up within the hour.
- **G4. Pictures:** settled, a pack ships its own (`compmd.preview`, decision 11), which the list shows; a pack's page draws its demo live. The builder takes none itself, as that would run pack code (decision 5).
- **G5. Moderation load:** settled, the maintainer alone for now, with the pull request's workflow doing every check it can first (decision 10).

## Tasks it leads to

Each becomes a task once this design is accepted, in the order the dependencies allow. A task in another repository
says so; the spec tasks need the maintainer's go on their wording, and the new repository and its DNS record are the
maintainer's to create.

| # | Task | Where | Needs |
|---|---|---|---|
| I1 | **The registry companion's `compmd.demo` and `compmd.preview`** (decision 11): the fields, their rules (a document of the pack; an image within the limits), the changelog; `compmd-pack build`'s check validates them; `create-pack` writes `demo` for a new pack | this repository | — |
| I2 | **The pack index in the registry companion**, its section 6: the files (decision 8), the entry (decision 9) with a JSON Schema for each file, that entries never change but to add `withdrawn` (decision 12), and what a client may do with them; the changelog | this repository | — |
| I3 | **Our packs name their demo and picture**: each pack of `compmd-packs/` gives `compmd.demo`, and a `preview.png` of its demo, taken once by a script in this repository (the playground, light, at 16:9), and published with its next release | this repository | I1 |
| I4 | **What the index needs on npm**: that `@compmd/processor`, `@compmd/registry` and each pack of `compmd-packs/` are published at a version with I1 and I3, released as the repository releases them | this repository | I3 |
| I5 | **The repository `comp-markdown/index`**: its README (what the index is, how to list a pack, what is checked), `listing.json` with CompMD's packs, its licence, GitHub Pages at `index.compmd.dev` (the DNS record in Route 53, beside the site's), and the root page | new repository; the maintainer creates it and the record | — |
| I6 | **The builder script** (decisions 9 and 16): reads the listing, npm and each new version's tarball, writes the entries, the demos' files and pictures, `packs.json`, `names.json` and the report; tested against a registry served from the test, as `@compmd/registry`'s tests serve one | `comp-markdown/index` | I2, I4, I5 |
| I7 | **The built-ins' entries** (decision 6): `@compmd/core`'s and `@compmd/basics`' from the processor the script depends on, written when its version is new | `comp-markdown/index` | I6 |
| I8 | **The publishing workflow** (decision 14): hourly, when the listing changes, and by hand; runs the builder and publishes to Pages; the report as the run's summary | `comp-markdown/index` | I6 |
| I9 | **The pull request's checks** (decision 10): the listing's format, each added pack on npm and not listed, its entry built by the builder and shown in the comment, its licence, picture and demo, names close to listed ones flagged; one comment, updated at each push | `comp-markdown/index` | I6 |
| I10 | **The Components page on the index** (decision 17; CMD-12, rewritten): one static page, the list from `packs.json` with its pictures and a filter, a pack's page from its entry with its params, docs, README and import, its demo drawn live in the strict sandbox with the pack from npm, Try it; checked against an index served from the test. Replaces the first design (CR-252), and what CMD-12 wrote for it that the page doesn't use | this repository | I2 (the format); live once I8 runs |
| I11 | **The playground opens a listed pack's demo** (`?pack=@scope/name`): the entry's demo and files, the pack fetched from npm, as Try it needs | this repository | I2 |
| I12 | **The language server's known packs from the index** (decision 7): a Rust client on `ureq` with a cache, `Packs::known` from `packs.json` and `names.json`, completion, auto-import and quick fixes from it, hover docs from the imported version's entry, the `compmd.packs.index` setting, off with `compmd.packs.network: false`; `@comp-markdown` no longer a default suggested scope; [the language server's design](language-server.md), decision 7, says so | this repository | I2 |
| I13 | **The Developer Tools' list of packs**: browse the index, open a pack's demo, copy its import | this repository | I2, I11 |

I10 to I13 can be built against a copy of the index made by I6 before I8 publishes the real one.
