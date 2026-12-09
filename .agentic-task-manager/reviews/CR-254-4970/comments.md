## docs/pack-index.md:123 · round 1 · t1
> - **G1. Hosting:** a subdomain of its own (`index.compmd.dev`, decision 13), or a folder of the website (`compmd.dev/index/`), which would tie its updates to the site's deploys.

- [x] **Hakan Serce** · 2026-12-01T06:03:56Z · c1
  I would like to host it on a github repo like compmd/index, and with index.compmd.dev subdomain. Let's clarify what is served from index.compmd.dev vs from compmd.dev/components page
  - **claude:b9a31f8c** · 2026-12-01T06:05:01Z · c3
    Done. Decision 13 now names the repository `comp-markdown/index`, served at `index.compmd.dev`. Our GitHub organization is `comp-markdown`, so I read your "compmd/index" as that; say if you meant another name.

    A new decision 15 sets out what each address serves:

    - **`index.compmd.dev` is data, for tools:** the JSON files (`/v1/packs.json`, `/v1/names.json`, each entry, each demo's files), and at `/` a short page saying what the index is and how to list a pack. The index's workflow builds it from the listing and npm. GitHub Pages serves every file with `Access-Control-Allow-Origin: *`, so a page or an editor anywhere can read it.
    - **`compmd.dev/components/` is pages, for people:** the list by category, and a page per pack with its params, docs, README, live demo, Try it, and how to import it. The website's build makes it from the index.

    So there's one source of what a pack is, the entry, and two readers of it. To keep the site's pages current, the index's workflow asks the site's to deploy (a `repository_dispatch`) after it publishes. That needs a token in the index repository's secrets, noted under G1.

## docs/pack-index.md:124 · round 1 · t2
> - **G2. `compmd.demo`** (decision 11) is a change to the registry companion, as `compmd.category` was.

- [x] **Hakan Serce** · 2026-12-01T06:04:22Z · c2
  compmd.demo? what is that?
  - **claude:b9a31f8c** · 2026-12-01T06:05:01Z · c4
    It's a proposed new key in `package.json`'s `compmd` object, the one that already holds `document`, `languages` and now `category`. It names the pack's demo, a CompMD document that shows the pack's components off: what every pack of `compmd-packs/` has today as `demo.comp.md`, and what `create-pack` writes.

    The spec doesn't say a pack has a demo, or where. So for another author's pack, the builder couldn't find one to show on the website or open in the playground. With `"compmd": { "document": "index.comp.md", "demo": "demo.comp.md" }` it can. I've reworded decision 11 to say this.

    The alternatives are:
    - **A convention with no field:** "a file named `demo.comp.md` beside the document". It needs no spec change, but it's a rule a tool has to know, written nowhere.
    - **No demos:** the index shows only each signature's `examples` (spec §7.3), which the spec already has. Those are short, one per use, rather than a showcase.

    My recommendation is the field: it's one line in the companion spec, like `category`.
    - **Hakan Serce** · 2026-12-01T06:07:14Z · c5
      ok, this is fine.

## docs/pack-index.md:106-107 · round 2 · t3
> 15. **`index.compmd.dev` serves data; `compmd.dev/components/` serves pages for people** (decided by the user,
>     2026-12-01):

- [x] **Hakan Serce** · 2026-12-01T06:09:11Z · c6
  is compmd.dev/components a dynamically rendered page, or is it going to have to be built regularly? I'd prefer the former.
  - **claude:b9a31f8c** · 2026-12-01T06:10:39Z · c8
    Dynamic, as you prefer: a new decision 17. `compmd.dev/components/` is one static page, the site's header and footer around an empty main. Its script reads the index from `index.compmd.dev` in the reader's browser each time it opens:

    - `/components/` draws the list from `packs.json`;
    - `/components/?pack=@scope/name` draws a pack's page from its newest entry (or `&version=`), with the demo drawn live in the strict sandbox and the pack fetched from npm.

    The address is a query, not a path, because GitHub Pages serves only files.

    So a new pack or version shows up as soon as the index publishes. The site isn't rebuilt, and the deploy hook from the last round is gone.

    **The trade-offs, in the doc:**
    - Without the script, or if the index can't be reached, the page says so and links to the index.
    - The site's own search doesn't list packs; the page has its own filter.
    - The list has no pictures, since a pack's own page draws its demo live.

    The site's checks open the page against a copy of the index served by the test, so they never depend on the live index.
    - **Hakan Serce** · 2026-12-01T06:14:49Z · c10
      we could get a small image while registering a pack with the index as part of the pull request, and we could show that in the list. Then, in the component detail page we can dynamically render the demo document, would that work? what is te industry best practice on this by the way?
      - **claude:b9a31f8c** · 2026-12-01T06:15:16Z · c11
        Yes, that works: a small picture on each card, and the detail page drawing the demo live, as decision 17 has it now. The only question is where the picture comes from.

        **What others do.** There are two models:
        - **The picture ships in the package**, named by its manifest, and the store copies it:
          - VS Code's Marketplace (`icon` in `package.json`, and images in the README);
          - Grafana's plugin catalog (`info.logos` and `info.screenshots` in `plugin.json`);
          - Raycast's store, where screenshots sit in the extension's `metadata/` folder and come in through the same pull request as the code.
        - **The picture is uploaded to the store separately:** Chrome's Web Store, JetBrains' Marketplace (screenshots beside the plugin) and Figma's Community (a cover image).
        - **Listings made by pull request** (Obsidian's community plugins, Homebrew) mostly have no pictures; Obsidian shows the README.

        **For us I'd take the first model:** the picture is a file of the pack, named in the companion's `compmd` object, as the demo is: `"preview": "preview.png"`.
        - It's versioned with the pack, so it shows the version it describes, and changes when the author publishes a new version, without coming back to the index.
        - The builder copies it into the entry, as it copies the demo's files. It's an image, not code: PNG, WebP or JPEG, at most 200 KB, shown at a fixed ratio, say 16:9.
        - The reviewer sees it when the pack is listed, with the rest.
        - With no picture, the card shows the pack's name and summary, as decision 17 has now.

        A picture added in the listing's pull request instead would be the store model: simpler for a first version, but it would describe no version in particular, and an update would mean another pull request. Your call. If the first, `compmd.preview` is another companion field, like `demo`, so it needs your go on the spec.
        - **Hakan Serce** · 2026-12-01T06:17:23Z · c12
          first is good
          - **claude:b9a31f8c** · 2026-12-01T06:17:54Z · c14
            Written in, round 4: decision 11 adds `compmd.preview` (PNG, WebP or JPEG, at most 200 KB, shown at 16:9), the entry and `packs.json` carry it, the list shows it (decision 17), and G2 and G4 are settled. The field’s wording goes with the companion spec’s task, with `compmd.demo`.

## docs/pack-index.md:121-122 · round 2 · t4
> 14. **The builder is a package of this repository, `@compmd/index`**, with the index's types and a reader for clients.
>     It uses `@compmd/registry` to find versions and fetch tarballs (checked against their integrity and the host's size

- [x] **Hakan Serce** · 2026-12-01T06:09:36Z · c7
  what is the input and output of the builder
  - **claude:b9a31f8c** · 2026-12-01T06:10:42Z · c9
    It was missing from the design; a new decision 16 sets it out. In short:

    **In:**
    - `listing.json`: the listed and withdrawn packs;
    - the index as last published: which entries exist;
    - each listed pack's npm metadata: versions, tarball URL, integrity, publish time, deprecated or unpublished;
    - the tarball of each version that has no entry yet, checked against its integrity and the 10 MB cap;
    - the processor's own `@compmd/core` and `@compmd/basics`, for the built-ins.

    **Out:**
    - an entry (with its demo's files) for each new version, written once;
    - `packs.json` and `names.json`, rewritten every run;
    - the built-ins' entries, when the processor's version is new;
    - a report of each version it couldn't build and why (a tarball that doesn't match its integrity, a pack over the cap, an F diagnostic, no `compmd` field). Such a version gets no entry and is tried again next run, so a fix to the builder reaches it.

    It's a function of its input, so two runs on the same input write the same files. It runs no pack code, and reads only npm and its own repository.
    - **Hakan Serce** · 2026-12-01T06:17:53Z · c13
      do we still need this?
      - **claude:b9a31f8c** · 2026-12-01T06:18:20Z · c15
        We still need the builder: the Components page renders the index in the browser, but something has to write the index from npm. What we may not need is decision 14's choice of *where* it lives. I put it in this repository as `@compmd/index`, but with the index in a repository of its own (decision 13), it fits better there:

        - **The builder in `comp-markdown/index`** (my recommendation now), beside the listing and the workflow that runs it, using the published `@compmd/processor` and `@compmd/registry` from npm. Everything about the index is in one repository: a contributor sees how their pack is built, and the index's changes need no release of this repository. The built-ins' entries come from the processor version it depends on, so upgrading that dependency is how the built-ins update.
        - **What stays here:** nothing new. The companion spec defines the format. The website's page reads the JSON with a few lines of its own, and the language server with its own Rust reader, as decision 7 has it. No `@compmd/index` package.

        The alternative is decision 14 as written: the builder here, so it's tested by our CI with the processor at `main`, and the index repository only runs it. That ties the index's builder to this repository's releases.

        If you agree, I'll rewrite decision 14 to say the builder lives in `comp-markdown/index`, and drop `@compmd/index`.
        - **Hakan Serce** · 2026-12-01T06:19:31Z · c16
          I do not wan to have any backend service for this yet. So, why can't we handle this as part of the GH actions for now.
          - **claude:b9a31f8c** · 2026-12-01T06:20:11Z · c17
            That was the intent: no backend at all. The builder is only a Node script that the index repository’s GitHub Actions workflow runs (hourly, when the listing changes, and by hand); it writes static files that GitHub Pages serves. My wording ("a package", "a job") made it sound like more. Round 5 rewrites decision 14 to say so: the script lives in `comp-markdown/index` beside the listing, uses the published `@compmd/registry` and `@compmd/processor`, and nothing new goes in this repository (no `@compmd/index`). G3 is settled the same way: no npm webhook, since that would need a server, so a new version shows up within the hour.

## docs/pack-index.md:194 · round 5 · t5
> - **G5. Moderation load:** who reviews listing pull requests besides the maintainer, and in what time.

- [x] **Hakan Serce** · 2026-12-01T06:23:10Z · c18
  Just maintainer for now, but we need to build the review rules into the pull request validation workflows, so that most of the work is already done, before the maintainer even start looking into it.
  - **claude:b9a31f8c** · 2026-12-01T06:23:45Z · c19
    Written in, round 6: decision 10 now splits the review. The pull request’s workflow checks first and posts one comment (updated at each push) with a check that fails on any error: the change only touches `listing.json`; each pack is on npm, not listed already, with the `compmd` field and keyword; its newest version builds an entry with the builder itself, showing what the entry would say; an SPDX licence; the picture and demo within their rules; and a name close to a listed one, or in a CompMD scope, flagged for you. You then check only what a workflow can’t: that the README and picture are truthful, and that nothing is plainly malicious. G5 is settled.

## docs/pack-index.md:209 · round 6 · t6
> ## Tasks it leads to

- [x] **Hakan Serce** · 2026-12-01T06:25:24Z · c20
  Let's write the full list of tasks that will come out of this design.
  - **claude:b9a31f8c** · 2026-12-01T06:26:05Z · c21
    Written in, round 7: "Tasks it leads to" is now a table of thirteen, I1 to I13, each with where it is done and what it needs. Spec: I1 (`compmd.demo`, `compmd.preview`), I2 (the index companion). Our side: I3 (our packs’ demos and pictures), I4 (what must be on npm). The index repository: I5 (it, its README, listing and DNS), I6 (the builder script), I7 (built-ins’ entries), I8 (the publishing workflow), I9 (the pull request’s checks). Clients: I10 (the Components page, CMD-12 rewritten), I11 (the playground opening a listed demo), I12 (the language server), I13 (the Developer Tools). I10 to I13 can be built against a copy of the index before it is published. Once you accept the design I’ll add them as tasks, with these dependencies.
