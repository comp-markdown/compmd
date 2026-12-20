# The CompMD website

**Status: accepted.**

CompMD has a spec, a playground and packages, but no front door: someone who hears of it lands on a GitHub README. The website is that door: one page that shows what CompMD is and why it exists, in a way that makes someone want to try it, and that leads on to the three things they come for: **the spec**, **the playground**, and **how to use CompMD in their own application**. It is published with the playground, from this repository.

## Decisions

1. **One site, three parts, from this repository.** `website/` holds the landing page and this document; a build puts the landing page at `/`, the playground at `/playground/` and the spec at `/spec/`. Each part keeps its own folder (the playground in `website/playground/`). Since 2026-11-25 the playground is a page of the site's own build, no package of its own, with a configuration of its own for its packs ([pack settings by page](../../docs/vite-per-page-config.md)): readers write its documents, so the site's own pack is strict there. The playground is a page on the Developer Tools' editor (`@compmd/devtools`, a document's text beside its page), which is the part others reuse; what is the site's (the menu of documents, the host's stylesheets to try, the demo pack `minimermaid`) stays with it.
2. **Hosted on GitHub Pages, deployed by a GitHub Actions workflow** in `comp-markdown/compmd`, on every push to `main` that touches what the site is built from, once a day just after midnight UTC (00:17, added 2026-12-06, CMD-568: the blog's scheduled posts appear on their day, since `cblo` leaves a post dated ahead out of the build; GitHub stops a public repository's scheduled runs after 60 days without a commit), and by hand; never from a tag (changed 2026-11-25, audit B23, [releases](../../docs/releases.md), decision 7). A pull request that touches it runs the same build and check, and deploys nothing. Pushes update the drafts; a released spec's tag, pushed with its commit on `main`, adds its version of the spec, which never changes (decision 11), in that push's run, which fetches every tag. A static host is all the site needs: the playground makes no requests once loaded, and GitHub Pages sends `Access-Control-Allow-Origin: *`, which the playground's frame needs to load the site's scripts from its opaque origin (to check on the first deploy, with the frame's content security policy).
3. **The address is `compmd.dev`** (since 2026-11-15). The site went up at GitHub's own address, `comp-markdown.github.io/compmd/`, then moved to `compmd.hakanserce.com`, and then to `compmd.dev`, the apex of a domain of its own; GitHub's address redirects to it, and so does `www.compmd.dev`. The old `compmd.hakanserce.com` was retired, not redirected: it had been live for two weeks, and no released version of the spec links to it. The spec links to the site. Every page links with relative paths, as the playground already does, so the site works under any address, and a move is DNS records and the Pages settings.
4. **The landing page is one long page, built with Vite and Svelte** as the playground is, sharing its look (the logo, the ink, the one blue accent, light and dark) but louder: it is the one place CompMD sells itself. It is a static page first: the text, the layout and a snapshot of the live demo are HTML at build time, so it paints at once and reads without JavaScript; the live parts load after.
5. **The hero is the real thing.** A short CompMD document and the page it renders, side by side, and the reader can type in it: the processor (WebAssembly) and the sandbox load once the page has painted, and until then the hero shows the same document as a snapshot made at build time. Nothing on the page is a mock-up of CompMD; every example is processed by the processor. Since 2026-11-06 the document is a book club's page, prose first: a shelf of covers drawn with d3 by `shelf.js`, a file beside the document, which picks a book on a click, and under it the book's verdict and the club's rating, from `club.csv`. It renders through the sandbox in this page, as an app with components of its own does, and the playground opens it with its files.
6. **The spec is a page of the site, made for reading a long document**, `/spec/`, rendered from `compmd-spec-v1.md` at build time (GFM, through the processor's `plainHtml`):
   - a table of contents beside the text, every section and subsection, that marks where the reader is as they scroll, folds to a menu on a phone, and links each heading;
   - code highlighted at build time, so the page runs no script for it: YAML, JavaScript, TypeScript, ABNF and the Markdown examples, with CompMD's own syntax (`:::`, `{params}`, `{{paths}}`) marked in them;
   - the tables, notes and the rules (MUST, SHOULD) set to be scanned; a link to the source of each section on GitHub; light and dark;
   - the draft and each released version at addresses of their own, each linking to the others (decision 11);
   - its companion, *CompMD packs on a registry* (`compmd-registry-v1.md`), as a section of the same page after the spec, not a page or a menu entry of its own: in the contents, its headings a level below its title and its ids under `registry-`, so they can't meet the spec's. The links between the two, the spec's §6.4 to the companion and the companion's to the spec's sections, go within the page. Each version of the spec shows the companion as it was at that version, when it had one (`build/companion.ts`).

   The highlighting is [Shiki](https://shiki.style)'s, run at build time: VS Code's highlighting, its output plain HTML with no script. It is a new dependency, of the site's build only, with a grammar of our own for CompMD's syntax.
7. **"Use it in your app" shows real code that runs, and as little of it as can be.** One install line, now `npm install @compmd/vite @compmd/processor @compmd/sandbox` (2026-11-06, every package being on npm, with a note that the versions are `0.x` at an early stage and links to the releases and the changelog; from 1.0.0, a note that a 1.x release only adds, linking to what 1.0 promises, Release 1.0.0's decision 5), and three short snippets, each a tab: render a document in a page; keep it open in an editor (`OpenDocument`, splices); and run components written in React or Svelte. The third waits for how an application gives documents components of its own: today a document can name one only through a pack that defines it with its code, which makes the snippet long. The React and Svelte bindings are part of `@compmd/render` (`@compmd/render/react`, `@compmd/render/svelte`, with React and Svelte as optional peer dependencies), so no third package is needed. Each snippet is checked by a test that runs it, so it can't go stale. It needs the two packages published on npm; until then the install line says so and links to their folders on GitHub. Once they are, the install line and the snippets are those of the latest release ([how releases work](../../docs/releases.md)).
8. **Visits are counted, not readers tracked**, with [GoatCounter](https://www.goatcounter.com): open source, free for a site like this, without cookies, counting page views, referrers, browsers and countries and nothing that identifies a reader, so the site needs no consent banner. Its script is the only one from elsewhere; the playground's frame stays without network, as spec §15 asks of components. The account is the author's.
9. **"Under the hood": how it is built**, for the developers who'll judge whether to use it: the processor in Rust, run in the browser as WebAssembly; incremental processing, so a keystroke in a long document is processed in a fraction of a millisecond (with the measured numbers); diagnostics with fixes, and hints at the caret; the CEL profile implemented from scratch, type-checked before it runs and evaluated within a work budget, with CompMD's `md.` functions; and the conformance set any implementation can run. Each point links to where it is documented.
10. **Security has a section of its own: "Safe to open".** A CompMD document can come from anyone, and the page says plainly what opening one can and can't do, and why:
    - **The threat:** a document from a stranger, or a pack it imports, trying to run code in the reader's page, read the reader's data or session, send data out, run forever, or act in the reader's name.
    - **What stops it:** `compmd` definitions run no code at all, only Markdown, params and slots; code in JSX, Svelte or JavaScript runs sandboxed, seeing only its params and slots, with no network, no storage or cookies, no navigation, and stopped when it runs too long; data comes only from origins the reader or the host allows, never ones a document grants itself; text is escaped, and raw HTML is limited to a short list of safe tags; expressions run within a work budget, and expansion within a size limit, so no document can hang the page; components a host trusts with more act outside the document only on the reader's action, after showing what they'll do.
    - **How it is built in this implementation:** the playground's frame (a sandboxed iframe with an opaque origin and a content security policy that allows only its own files), the expression budget, the expansion limit, the checks that refuse recursion.

    Each point links to the spec's section 15 and the code that enforces it.
11. **Drafts follow `main`; releases are frozen**, as W3C publishes a spec's Editor's Draft from its repository beside its dated versions, and CommonMark its `dev` spec beside its numbered ones:
    - Until version 1 is released, `/spec/` is the draft from `main`, with a "Draft" banner.
    - A release tag (`spec-v1.0`) adds `/spec/1.0/`, the spec as it was at that tag, never changed after; `/spec/` then shows the latest release, and `/spec/draft/` the draft.
    - Pages replaces the whole site on every deploy, so each build makes every released version again, from the spec at its tag (`git show spec-v1.0:compmd-spec-v1.md`): reproducible, with no old build kept anywhere.
    - The landing page and the playground follow `main`.
12. **Search covers the whole site** (added 2026-11-03): a Search button in the header of every page, and the `/` key, open a dialog that searches the landing page, the spec at `/spec/` with its companion, and the guides, section by section, as the reader types. The site is static, so the index is made with it, from the pages as they are rendered, and searched in the browser with [MiniSearch](https://lucaong.github.io/minisearch/) (about 7 KB gzipped), our own index rather than a tool's, so its sections and results look as the site does. Both load the first time search opens, so the landing page's budget doesn't change.
13. **One look for every page** (2026-11-06): the playground is a page of the site, with the site's header (search included) and footer, on `base.css`; its own controls, the document and the host's stylesheet, sit in a toolbar under the header, beside a one-line tagline. The header and the footer span the window on every page, so the logo and the places stay put from page to page; GitHub is a quiet icon after search, a link out of the site rather than a place in it, shown on phones too. The spec and the guides span the window too: the contents at its start, the text at a readable width, and from 1200px an *On this page* column; the guides' shelf shows its books as cards. Every select and bordered control has one look and one hover. The Developer Tools keep their own stylesheet, in their shadow root, with the same palette.
14. **What the page says of the repository is counted when the site is built** (2026-11-06), never written by hand: the conformance set's cases and the processor's gzipped size (`build/facts.ts`), and the packages' version the guides are written for, from `@compmd/processor`'s `package.json`. A measured time, such as a keystroke's, is quoted with its machine instead.
15. **Link previews and search engines** (2026-11-06): every page has a description of its own (a guides page, its first paragraph) and Open Graph and Twitter card tags (`src/Meta.svelte`), with the site's card, `og.png`, made by the build from the hero's line (`build/card.ts`, `scripts/card.ts`). The build writes `sitemap.xml`, every page it makes, `robots.txt`, and `404.html`, the site's header and search with the places to go from.

## The landing page

One column of sections, each a single idea with something to look at; nothing hidden behind a click. In order:

```text
┌──────────────────────────────────────────────────────────────┐
│ [logo] CompMD                      Spec  Playground  GitHub  │  header, sticky, thin
├──────────────────────────────────────────────────────────────┤
│ Markdown with components.                                    │  hero: one sentence, the
│ Readable as text, rendered as a page.                        │  demo, two buttons
│ ┌──────── report.comp.md ───────┐ ┌────── the page ───────┐  │
│ │ ::: grid {min=14rem gap=m}    │ │ ┌──────┐ ┌──────┐     │  │
│ │ :: stat[Revenue]{value=…}     │ │ │ $48k │ │ +12% │     │  │
│ │ ...                           │ │ └──────┘ └──────┘     │  │
│ └───────────────────────────────┘ └───────────────────────┘  │
│ [Open the playground]  [Read the spec]                       │
├──────────────────────────────────────────────────────────────┤
│ Why: Markdown stops where pages start — and the fixes leave  │  why: the gap, in three
│ Markdown behind (MDX is code; templates hide the text).      │  short beats
├──────────────────────────────────────────────────────────────┤
│ What: five things, each source beside its page               │  what: components, slots,
│  components · data · inputs · layout · your own components   │  data, inputs, layout,
│                                                              │  host components
├──────────────────────────────────────────────────────────────┤
│ Safe to open: a document from anyone can't run code in       │  security: the threat,
│ your page, reach your data, or call home                     │  what stops it, how
├──────────────────────────────────────────────────────────────┤
│ Still Markdown: the same file in a plain renderer            │  degradation (spec §14):
│  (GitHub, an editor) reads fine — the fallbacks              │  a toggle, CompMD / plain
├──────────────────────────────────────────────────────────────┤
│ Great for plain Markdown too: no components needed           │  plain Markdown, rendered
├──────────────────────────────────────────────────────────────┤
│ Use it in your app: [Page] [Editor] [React/Svelte]  + code   │  snippets, install line
├──────────────────────────────────────────────────────────────┤
│ Under the hood: Rust · WebAssembly · incremental · CEL ·     │  how it is built, with
│ diagnostics and hints · conformance                          │  numbers and links
├──────────────────────────────────────────────────────────────┤
│ Where next: Spec · Playground · Conformance · GitHub · npm   │  the portal, as cards
├──────────────────────────────────────────────────────────────┤
│ Apache 2.0 / CC BY 4.0 · Copyright © 2026 Hakan Serce        │  footer
└──────────────────────────────────────────────────────────────┘
```

- **Hero.** One line that says what it is, one that says why it's different; two buttons, one opening the hero's document in the playground; the live document beside its page, an arrow between them. The document reads as prose someone writes, with what only CompMD does in it: the book club (decision 5), a component drawn by a file beside it that the reader clicks, data from a CSV file, an input, and a value from the data shown by a component. Its text opens scrolled to its heading, the end of its frontmatter above it. On a laptop's screen the hero leaves room for the top of the next section, so the page reads as going on.
- **Why.** The problem in three beats, each a sentence and a small figure: Markdown can't place a chart or a card; the usual way out (MDX, templates) turns the text into code; CompMD adds components that read as text and degrade to plain Markdown.
- **What.** One row per feature (components and slots, data, inputs, layout, components of your own in JSX or Svelte): its title and line above, full width, then a few lines of source beside what they render, each half the width (one under the other on a phone), processed by the processor at build time. The inputs row goes live, so the reader can change its input; the JSX row runs in the playground's sandboxed frame, loaded from the playground beside the page.
- **What, continued.** After the code renderers, an inline component in each row of a table, a sparkline drawn by a file beside the document: what no other Markdown renderer can put in a table cell.
- **Safe to open.** Decision 10's three parts, as three columns on a wide screen: the threat, what stops it, how this implementation builds it. A small figure of the sandbox: the page, the frame inside it, and the component inside the frame with nothing leading out. It comes right after *What*, whose last rows run code in a sandbox: the sandbox is one of CompMD's biggest differences, so the reader meets it while the features are fresh, before the page turns to plain Markdown and to apps (moved up 2026-11-17).
- **Still Markdown.** A team's offsite note, a heading, prose, a grid of its two days, a callout and a note, that reads well both ways. The same document twice, switched by a toggle: as CompMD renders it, and as GitHub or any Markdown renderer shows it, fallbacks and all (spec §14). This is CompMD's strongest point, and one the formats it is compared with (`existing-specs-comparison.md`) mostly give up, so it gets room: a file written in CompMD stays a good Markdown file for every tool that already reads Markdown.
- **Great for plain Markdown too.** A document with no components at all is a CompMD document, and gets what the processor and the renderer give every document: CommonMark and GFM as GitHub renders them, with alerts and math; a live preview that renders only the blocks an edit changed, and keeps the rest of the page as it was; every rendered block knowing the lines it came from, so a click on the page finds its source; links to a passage of the text; and diagnostics for broken links, footnotes and frontmatter. Each claim is checked against the processors the comparison covers before it goes on the page, and written as what CompMD does, not as what others don't.
- **Use it in your app.** The install line, three tabs of code (a Vite app, your own components, an editor), the site's own `stars` live, and a button to [the developer guide](guide.md), which replaced decision 7's snippets.
- **Under the hood.** The points of decision 9, each a short paragraph with a number or a figure, and a link to its documentation.
- **Where next.** The spec, the playground, the conformance set, GitHub, and npm, each a card with one line on what it is for.

**Look.** The playground's palette (ink `#1b2430`, accent `#3557c4`, cool paper, and their dark counterparts) and system fonts, so nothing loads to show the page; the logo's rounded strokes and its corner tile as the one motif, used sparingly (the tile marks the live parts). Motion, never for a reader who asks for less:
- the hero's page assembles block by block, once, on load;
- a contents wheel at the right, on a wide screen, shows the section being read in the middle and the ones before and after it smaller and fainter. It turns as the page scrolls, and a section chosen in it scrolls into view.

Responsive to a phone, where the hero stacks the document over the page and the wheel gives way to the page.

**Budgets.** The page before the live parts: at most 100 KB gzipped (a blog post's 200 KB: 110 KB set 2026-12-03 when its examples took CompMD's full grammar, 150 KB from 2026-12-06 when the renderer took the box controls, 200 KB from 2026-12-20, the maintainer's decision, when the longest post reached 152 KB at CompMD 1.3.0), painted within one second on a mid-range phone over a fast 3G profile. The live parts load after, and only on a screen that shows them. Measured in Chrome with Playwright, as the playground's are.

## The site

```text
/                  the landing page                     website/
/playground/       the playground                       website/playground/, a page of the site's build
/spec/             the spec: the draft, then the latest release   compmd-spec-v1.md
/spec/draft/       the draft, once a version is released          compmd-spec-v1.md on main
/spec/1.0/         a released version, frozen                     compmd-spec-v1.md at its tag
/guides/           the guides' shelf                          guides/README.md
/guides/<book>/    a guide's contents                         guides/<book>/README.md
/guides/<book>/<chapter>/  a chapter of a guide               guides/<book>/NN-<chapter>.md
/compmd/           the site's sandbox and packs' modules      @compmd/vite, compmd.config.json
/logo/             the logo files                       branding/
```

- `website/` is a pnpm workspace member with `pnpm build`, which builds the landing page and the playground, renders the spec, and assembles the site into `website/dist/`; `pnpm preview` serves it as Pages will, `Access-Control-Allow-Origin: *` included.
- **The workflow** (`.github/workflows/pages.yml`): the Rust toolchain of `rust-toolchain.toml` with the `wasm32-unknown-unknown` target, `wasm-bindgen-cli` at the version `Cargo.toml` pins, pnpm; then `pnpm -r build` and the site's build, and GitHub's Pages actions to upload and deploy. It checks out every tag, for the released versions of the spec. It shares its setup with the CI workflow ([`docs/ci.md`](../../docs/ci.md)).
- **The domain:** the DNS records (`A` and `AAAA` records from `compmd.dev` to GitHub Pages' addresses, a `CNAME` from `www.compmd.dev` to `comp-markdown.github.io`), the custom domain and HTTPS set in the repository's Pages settings (a site deployed by a workflow takes its domain from there, not from a `CNAME` file), and the domain verified for the `comp-markdown` organization, so no one else's Pages can claim it. Pages serves one domain per site, so the old address, `compmd.hakanserce.com`, went with the move (`website/README.md`, *Deploying*).
- **Links:** the CompMD README, the playground's About and header, and the spec's top link to the site; the site links back to the repository.

## Tests

- A Playwright check of the built site in Chrome, light and dark, at desktop and phone widths: the landing page's sections, the hero typing and rendering, the plain toggle, every link resolving within the site, the playground opening every document of its menu, the spec's table of contents.
- The snippets run as tests against the packages, as the packages' own tests do.
- The budgets, measured from the built site.

## Not in this change

- Publishing the npm packages and the crate (the `@compmd` scope on npm, versions, the crate's dependency on the fork of markdown-rs).
- The landing page written in CompMD itself, rendered by its own processor, so the page is its own example: after this Svelte version, which goes up first. It needs the renderer to take over HTML rendered at build time.
- A search of the spec, a blog, translations.
- The CI workflow ([`docs/ci.md`](../../docs/ci.md)).
