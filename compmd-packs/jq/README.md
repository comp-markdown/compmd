# @comp-markdown/jq

A [CompMD](https://compmd.dev/) pack that runs [jq](https://jqlang.org/) queries over a document's data, with no support from the host: each ` ```jq ` block, and queries computed from the document's data, show what jq outputs. It bundles jq 1.8.2 ([jq-wasm](https://github.com/owenthereal/jq-wasm)'s inline build, the WebAssembly in the module itself, nothing fetched) as one module, which runs in the host's strict sandbox. The design is item 15 of [docs/first-components.md](https://github.com/comp-markdown/compmd/blob/main/docs/first-components.md#jq).

## Use it in a document

````md
---
md:
  import:
    - from: "@comp-markdown/jq@1"
      names: [jq]
issues:
  - { number: 41, title: "Spring tides", sent: true }
  - { number: 43, title: "Night ferries", sent: false }
---

```jq {input=(md.doc.issues) render=both alt="The issues already sent"}
map(select(.sent)) | .[].title
```
````

- **A block** of ` ```jq ` runs its query over `input`; its `alt` is the output's text alternative. With `render=both` it shows the query, then the output. A reader without the pack, and GitHub, see the query.
- **`input`** is any JSON value the document has (a `json` param): its frontmatter's, YAML or TOML, a data file's records (`md.data.sailings`) or remote data, as they are. Without it the query runs over `null`, as `jq -n` does.
- **`raw`** writes strings as text, without quotes, as `jq -r` does: ```` ```jq {input=(md.doc.crew) raw} ````.
- **A leaf** takes the query as its `code` param, for a query made from data: a code block is never interpolated.
- **A query jq can't run** (one that doesn't compile, or fails on its input) shows the query, and the host reports what jq wrote, as it wrote it, as W118; the output shows again once it runs.

## Size

`dist/jq.js` is 1.3 MB: jq compiled to WebAssembly, inlined, so a host can load the module by URL or as text and nothing else is fetched. A host fetches it once per version, and only for documents that import it.

## Licences

The pack is Apache 2.0. `dist/LICENSES.md` lists what its module bundles, each with its licence: jq-wasm (MIT), which is jq compiled to WebAssembly. jq is MIT too; the libraries it builds in have their own licences, which jq's `COPYING` lists.

## Try it

From the repository (`pnpm install` at its root first):

```sh
pnpm --dir compmd-packs/jq dev     # the test page, demo.comp.md in host mode, each query in a strict frame
pnpm --dir compmd-packs/jq test    # the build, the component with jq in Node, the test page in Chrome and WebKit
pnpm --dir compmd-packs/jq lint    # the type check
```

## Releases

The pack has its own version, for its component's params; a new jq is a new version of the pack.

- **1.0.0:** for CompMD 1.0: it names the spec version it is written for, 1.0 (`compmd.spec`), and documents import it as `@comp-markdown/jq@1`.
- **0.1.1:** a picture for the pack index, `preview.png`.
- **0.1.0:** the first version.
