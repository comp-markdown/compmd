# The CompMD website

The landing page, with the playground and the spec, assembled into one static site and published on GitHub Pages at [compmd.dev](https://compmd.dev/). Why it is built this way is in [the design](docs/design.md).

| Address | What | Made from |
|---|---|---|
| `/` | The landing page | `src/App.svelte`, with the documents in `content/` |
| `/spec/` | The spec: the draft, then the latest release | `compmd-spec-v1.md`, and each `spec-v*` tag |
| `/components/` | The packs of components from the pack index, and a page for each (`?pack=@scope/name`) | `components/`, a page drawn in the reader's browser, with a configuration of its own |
| `/blog/` | The blog: its posts, tags and feed | `blog/`, built by `@compmd/blog` |
| `/playground/` | The playground | [`playground/`](playground/README.md), a page of this site with a configuration of its own |
| `/logo/` | The logo files | `branding/` |

## How it is built

- **The landing page** is Svelte, built by Vite, rendered on the server at build time and hydrated in the browser, so it paints from its HTML before any script runs, with its stylesheet inlined.
- **Every example is processed by the processor.** The documents in `content/` are processed and rendered when the page is built (`build/snapshots.ts`, served to the page as `virtual:snapshots`), and the page shows those snapshots until the processor loads. Then the hero is live (`src/live.ts`): its text can be edited, and the page follows. The example with an input is live in the same way. The example with a JSX component renders in the playground's sandboxed frame (`src/framed.ts`).
- **The contents wheel** (`src/SectionWheel.svelte`) shows the section being read, and turns as the page scrolls.
- **The spec page** is the spec's Markdown as plain GFM HTML (the processor's `plainHtml`), with the code highlighted by [Shiki](https://shiki.style) at build time (`build/highlight.ts`, with grammars of our own for CompMD's syntax and ABNF in `build/grammars.ts`). It has ids on the headings as GitHub gives them, a link to each heading's source, and the requirement words marked (`build/spec.ts`). It is static HTML: `src/spec.ts` only adds the scroll-spy and the phone menu. Each version goes in a folder of its own (`build/versions.ts`).
- **The PDFs.** Each book of the guides and each version of the spec downloads as a PDF typeset as a book, linked from its pages' status line. Chrome (the installed one, through Playwright) prints them at build time (`scripts/pdf.ts`), after Paged.js has laid the page out in pages by the book's stylesheet (`build/book.css`: the trim, the margins, a technical book's type, the cover, the title and copyright pages (`src/FrontMatter.svelte`), the contents with their page numbers, the chapter openers, the running heads), with an outline from the headings; the dev server prints one from the working tree when it is asked for, in a few seconds, without the examples' pictures (`build/print.ts` for both). A book is printed from a page of its own, its cover, title and copyright pages, its contents and then every chapter (`build/book.ts`, `src/Book.svelte`), which is removed once printed, with a picture of what each example renders taken from the playground (`build/previews.ts`); the spec from its page, companion included. The site's print styles (`@media print` in `src/spec.css`) still apply under the book's: they leave out the site's header and navigation, wrap code, and print light, so a single page prints well from the browser too.
- **Search.** The Search button in the header of every page, or the `/` key, opens a dialog that searches the site as you type: each section of the landing page, the spec at `/spec/` with its companion, and every page of the guides, from one heading to the next. The prerender writes the index, `search.json`, from the pages as it renders them (`build/search.ts`), and the dev server makes it from the working tree when it is asked for. The browser loads it, with [MiniSearch](https://lucaong.github.io/minisearch/), the first time search opens, so a page that is only read loads neither; titles count more than text, and words match by their start and with a typo (`src/search.ts`). A result names where the section is and shows the text around the words found. Followed, it opens at the first of those words in its section, all of them marked for four seconds with the CSS Custom Highlight API, which changes nothing in the page; a browser without it opens at the section.
- **The blog** ([its design](docs/blog.md)) is the folder `blog/`, an app of its own (its `package.json` installs the libraries its posts' components use, `d3`): each post a CompMD document in `blog/posts/`, with its configuration and theme, and the site's own pack (`app/`) for its components. A post can use a file the site keeps elsewhere, shared with it by `build/blog.ts`: the first post shows the landing page's book club, `content/shelf.js` and `content/club.csv`, from the one copy. The prerender builds it with [`@compmd/blog`](../npm-packages/blog/README.md) (`build/blog.ts`) in a layout made from the site's header and footer (`src/BlogLayout.svelte`), into `dist/blog/`, with its posts in search and its pages in the sitemap; the dev server builds it from the working tree for each page asked for, drafts included, and reloads its open pages when a file of the blog is saved. Each post's comments are a discussion in the repository's "Blog" category, through [giscus](https://giscus.app), loaded once a reader scrolls to them.
- **The guides for AI agents** are served at the root, where agents look for them ([llmstxt.org](https://llmstxt.org)): `llms.txt`, the short index with the ten rules and the links, and `llms-full.txt`, the full guide. Both are `spec/`'s files as they are, copied in by `scripts/assemble.ts`.
- **The snippets** of "Use it in your app" are the files in `snippets/`, which tests run as they are written.
- **Visits are counted** with [GoatCounter](https://www.goatcounter.com), without cookies (`src/count.ts`). Its script loads once a page has loaded, on the landing page and the spec page, never in the playground's frame. It counts only on the published site: served from this machine, as by `pnpm dev` and `pnpm check`, it doesn't load.

- **The Components page** (`components/`, [the pack index](../docs/pack-index.md), decision 17) is one static page whose script draws what its address names from the pack index at `index.compmd.dev` (read with `@compmd/registry`'s pack index functions, as the playground's `?pack=` and the Developer Tools' Packs tab read it): the list of packs from `packs.json`, by category with a filter; a pack's page from its entry, its components' params and docs, its README (rendered by `plainHtml`), how to import it, and its demo drawn live in the sandbox's strict frame with the pack fetched from npm by the reader's browser, with Try it in the playground. Its configuration (`components/compmd.config.json`) names npm and trusts nothing of the site's, as the playground's. Without the script, or when the index can't be reached, it says so and links to the index. `components/test/` builds it and opens it in Chrome against an index and npm served by the test.
- **The playground** (`playground/`) is a page of this site's build, with a configuration of its own (`playground/compmd.config.json`): readers write its documents, so the site's own pack (`app/`) is strict there and runs in frames, where the landing page trusts it ([pack settings by page](../docs/vite-per-page-config.md)). Its `packs/minimermaid` is a package of its own, which `pnpm packs` builds first.

`pnpm build` runs:
1. `pnpm packs`, then `vite build`: the pages' scripts and styles, the playground's among them.
2. The server build of the pages.
3. `scripts/prerender.ts`: writes the rendered pages, the landing page, each version of the spec, the guides' pages, the blog and each book's page to print, and the search index, into `dist/`.
4. `scripts/assemble.ts`: copies the logo in.
5. `scripts/pdf.ts`: prints the PDFs, each book's and each version of the spec's, in Chrome.
6. `scripts/card.ts`: shoots the site's card, `dist/og.png`, in Chrome.

## Commands

They need the packages built first: `pnpm -r build` from the root builds them all, this site last.

```sh
pnpm dev       # the dev server, at http://localhost:5173/; the spec page renders from the working tree
pnpm build     # the site, in dist/
pnpm preview   # dist/ served as GitHub Pages serves it, at http://localhost:4173/
pnpm check     # the built site checked in Chrome: every page, light and dark, desktop and phone, styled before its script; the PDFs' outlines and text, their contents' page numbers and the examples' pictures; the live parts; the links; the spec's contents; search; the playground's documents; the budgets
pnpm lint      # eslint, tsc and svelte-check
pnpm test      # the snapshots, the spec's rendering and highlighting, the versions, the prerender, the books to print, the search index and its snippets, the snippets, the dev server's first paint; the playground's documents, and its page in Chrome
pnpm bench     # the playground's budgets, in Chrome
```

A new post for the blog is started with `cblo new`, run in `blog/`: the workspace's own `@compmd/blog`, linked into this site's `node_modules` and built by `pnpm -r build` (or `pnpm --dir ../npm-packages/blog build` after a change to it), so no install is needed. `pnpm dev` then shows it at `/blog/`, drafts included, and its open pages follow each save.

```sh
cd blog
../node_modules/.bin/cblo new "Its title"   # blog/posts/its-title.comp.md, a draft
```

The dev server serves the playground at `/playground/` too, from its source.

## Budgets

`pnpm check` measures them on the built site:

- **Size:** the landing page before its live parts is at most 100 KB gzipped. It is 45 KB (2026-11-03, with search's button and dialog; the index and MiniSearch load only when search opens).
- **Paint:** the largest paint is within 1 s on a mid-range phone over fast 3G (Chrome, CPU slowed 4×, 562 ms round trips, 1.47 Mbps; median of 5). It is 0.77 s.

Measured on 2026-10-30 on an Apple M4. Without the prerender, the page painted at 1.77 s, since nothing showed until its script had run.

## Deploying

`.github/workflows/pages.yml` builds the site, checks it in the runner's Chrome (`pnpm check --no-timing`, since a shared runner's timings vary too much to hold the paint budget), and deploys it to GitHub Pages. It runs:
- on every push to `main` that touches what the site is built from, which deploys; a released spec's tag is pushed with its commit, and that run fetches it and adds the spec's page;
- on every pull request to `main` that touches it, which builds and checks the site and deploys nothing;
- by hand.

It never runs on a tag: a tag's run would build the site from the tag's commit, and the `github-pages` environment deploys from `main` only.

The repository's Pages source is "GitHub Actions" (Settings, Pages). The site's own address, `compmd.dev`, was set up on 2026-11-15, in Route 53:
1. The domain verified for the `comp-markdown` organization (its settings, Pages), so no one else's Pages can claim it, by a TXT record, which must stay.
2. `A` and `AAAA` records from `compmd.dev` to GitHub Pages' four addresses each, and a `CNAME` record from `www.compmd.dev` to `comp-markdown.github.io`.
3. The custom domain set in the repository's Pages settings, with HTTPS enforced. GitHub's own address, `comp-markdown.github.io/compmd/`, and `www.compmd.dev` redirect to it.

The site's address before, `compmd.hakanserce.com` (2026-10-30 to 2026-11-15), was retired, not redirected: Pages serves one domain per site, and the name had been live for two weeks, with no released version of the spec linking to it. Its `CNAME` record was deleted with the move, so the name points nowhere. Packages released before the move still name it as their homepage on npm and crates.io; each package's next release names `compmd.dev`.

A resolver that looked a name up before its record existed keeps "no such name" for up to 15 minutes (the zone's SOA TTL), so GitHub's DNS check can fail for that long after a record is created.
