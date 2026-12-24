# @compmd/devtools

The [CompMD](https://compmd.dev/) Developer Tools as a part any page embeds ([the design](https://github.com/comp-markdown/compmd/blob/main/docs/devtools.md)): a document's text on the left, its page on the right, updated as you type, with the views of what the processor makes of it and of what its sandbox does. The [playground](https://github.com/comp-markdown/compmd/blob/main/website/playground/README.md) is a page that embeds it.

First released at 0.3.0, with the sandbox's observer it reads, and versioned with the other packages. Two ways to embed it (decision 3): the editor, below, and the inspector, attached to a view a host app already renders (*The inspector*).

**Versions:**
- **1.1.0:** on the sandbox's 1.1.0; nothing else changed.
- **1.2.0:** a component whose pack, fetched from a registry, imports a library pack draws instead of showing its fallback: its frame is given the library's code too (`chord-sheet`, which needs `@comp-markdown/chordsheetjs`).
- **1.2.1:** nothing changed; released with `compmd-lsp` 1.2.1, whose Windows binaries start without the Visual C++ runtime.
- **1.3.0:** on the sandbox's 1.3.0: state a component keeps ([the design](https://github.com/comp-markdown/compmd/blob/main/docs/component-state.md)). `mountPreview`'s `stateFiles` is where the page's uses save their state files, and the Sandbox tab shows each use's mode beside it, with why it is in `view`.
- **1.4.0:** a document's `hostFiles` are the files the editor's page gives itself (`@compmd/sandbox`'s `files`), so its uses' file params read them where nothing beside the page serves them, as a listed pack's demo's (`@compmd/registry`'s `demoFiles`).
- **1.5.0:** nothing changed; released with `@compmd/render` 1.5.0, whose zoomed box no longer stops a wheel's scroll short in WebKit, and `compmd-lsp` 1.5.0, which asks nothing about npm.
- **1.6.0:** `mountPreview` takes `wikiLink`, where a wiki link leads. Links to other documents work when the server gives each document's page at its path under `files`; in host mode a link to a heading scrolls to it, and Back returns to the reader's place in the page.
- **1.0.0:** on the sandbox's 1.0.0, whose frames speak the protocol's version 9. `mountPreview`'s `events` is optional: without it the preview shows a document of its own, which `request` gives whole, once. `inspector: false` shows the page alone, with no tab bar, and `resolve` gives the address each relative destination stands for. From 1.0.0, a 1.x release only adds to what *Stable surface* names ([what 1.0 promises](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)).
- **0.20.0:** on the sandbox's 0.20.0, whose frames speak the protocol's version 8; nothing else changed.
- **0.19.0:** on the sandbox's 0.19.0, so the preview shows a provider's page in a use's box; nothing else changed.
- **0.18.0:** the preview shows a file as the writer saved it: given `files`, where the server serves the project's files, it passes each `files` event's paths to the sandbox's `view.filesChanged`, and the images and components' files that read them load again (`projectFileUrl` writes a path's URL). On the sandbox's 0.18.0.
- **0.17.0:** a document's own files (a data file, a document it imports) are edited beside its text, and the page follows: a `SupportingFile` with a `path` in the request's `files` is editable (`Editor.editFile`, `fileText`), the others read-only as before. On the processor's, the renderer's and the sandbox's 0.17.0. Breaking, for code that imports its types: `Fetched` is `PackFetchReport` (also from `@compmd/devtools/testing`). The host styles give a box's controls a look of their own (`--compmd-control-background`, `-color` and `-border`), but for Unstyled, which keeps the renderer's.
- **0.16.0:** the Console lists what a framed component threw after it drew (W118, its drawing kept). The hint line explains an operator or a literal at the caret: how it is written, what it does, an example with its result. CompMD and Markdown are highlighted by CompMD's own grammar, as the editors colour them, in the editor and the page. On the sandbox's 0.16.0.
- **0.15.0:** under the Apache License 2.0 from this version (MIT before). Host styles: given `hostStyles`, the URL of the package's `host-styles/` folder, the preview's bar offers **Host style**, the page's look chosen from stylesheets a host might give it (`HOST_STYLES`, `hostStyleOf`, `hostStyleUrl`: Reference, GitHub-like, Documentation, Fancy, Terminal, Magazine, Hand-drawn and Unstyled), which its uses' frames follow, the choice kept in a cookie for the next run; `hostStyles(path)` of `@compmd/devtools/vite` serves the folder on a site's dev server and writes it in its build (`@compmd/devtools/host-styles/<id>.css`). `stylesheets` apply in host mode too, linked in the preview's shadow root, and once they load the uses read their boxes' type again. `compmd-pack dev` is this preview, in host mode. The preview shows the sandbox's dialog asking the reader about a data origin: give `mountPreview` an element of its own, not `document.body`, where the dialog goes and a shadow root would hide it. In the editor, an input in a rendered example sets that example's own input, the document's unchanged. A built module the request holds empty is one the host's frames load themselves, and isn't given as code. Given `packIndex`, a pack index's root and how the host opens a pack's demo, the editor has a third tab, **Packs**: the index's packs by category with a filter, each with its picture, **Open demo** and **Copy import**. On the sandbox's 0.15.0.
- **0.14.0:** a signature's documentation shown: the hint line gives a component's `doc`, its first sentence; the editor and the preview draw each example of the document's own definitions under its definition, its source then what it draws; the **Components** tab draws the examples of each component the document uses under it, the built-ins' among them (a host-language component there shows its fallback). On the sandbox's 0.14.0.
- **0.13.0:** the release's version, on the sandbox's 0.13.0; nothing else changed.
- **0.12.0:** the preview (`mountPreview`), the page of a document the writer edits in another editor, full window, with the CompMD Inspector behind a tab: a language server serves it and sends each change, and it scrolls to the block being edited. The editor's worker reports W104 for a document's own components, with the processor's component reader. The hint line names a code block's language and the component that draws it, or says that none does, and gives an expression function's first example with its result. On the sandbox's 0.12.0.
- **0.11.0:** `destroy()` ends the editor's and the views' workers; a worker that dies reports its error instead of showing "Processing…" for good; a pack whose fetch failed is asked for again after the next edit; a text-fragment link to another page opens as a link; a frame that navigated itself shows as `navigated`. On the sandbox's 0.11.0.
- **0.10.0:** the same tools as 0.9.0, on the sandbox's 0.10.0.
- **0.9.0:** the same tools as 0.8.0, on the sandbox's 0.9.0, with a host that allows every origin.
- **0.8.0:** the same tools as 0.7.1, on the sandbox's 0.8.0.
- **0.7.1:** the same as 0.7.0; its homepage and links name the website's new address, [compmd.dev](https://compmd.dev/).
- **0.7.0:** the same tools as 0.6.0, on the sandbox's 0.7.0.
- **0.6.0:** several diagnostics in the Console scroll together, not each on its own; a use whose frame never loaded shows as stopped.
- **0.5.0:** the same tools as 0.4.0, on the sandbox's 0.5.0.
- **0.4.0:** two tabs, the page and the CompMD Inspector, which holds the views as tabs of its own, with the Console docked under them; the Console's input, which evaluates an expression in the document; a click on the page puts the caret where it came from, and the caret outlines on the page what it is in; documents open with their packs pending while the registry fetches them; the reader asked before data from the web; a component that draws again taken off the problems.
- **0.3.0:** the first version.

```ts
import { mountDevtools } from "@compmd/devtools";   // npm install @compmd/devtools

const tools = mountDevtools(element, {
  sandbox: { base: "/sandbox/", modules },             // as `createSandbox` takes it (@compmd/sandbox)
  document: { request, files, hostFiles },            // a processor's request, the files shown beside its text, and those its page gives itself
  registries: { registries: { "*": "https://registry.npmjs.org/" }, fetch: "direct" },   // for packs the request lacks
  stylesheets: ["/sandbox/docs.css"],                 // the host's stylesheets for the page
  shareLink: (select) => `${location.pathname}?select=${select}`,   // offers to copy a link to the selected text
  packIndex: { root: "https://index.compmd.dev/v1/", openDemo: (name) => location.assign(`?pack=${name}`) },   // the Packs tab
});
tools.open(other);                                    // another document, in a new page
tools.styles(urls);
tools.state;                                          // diagnostics, problems, timings
tools.destroy();
```

It is written in Svelte and compiled into the package, so a page in any framework embeds it with this function, and needs no Svelte of its own. It renders in a shadow root, with its stylesheet, so the page's styles can't reach in and its own can't leak out.

**Its workers** are files of their own beside it, which it starts with `new Worker(new URL("./worker.js", import.meta.url))`; they import `@compmd/processor`, whose WebAssembly is a file too. A bundler that builds workers (Vite, webpack 5) builds them with the host's page. Vite does so only for a package it doesn't pre-bundle: list `@compmd/devtools` in `optimizeDeps.exclude`.

## The inspector

Given the view a host already renders (`createSandbox(…).open(…)`, `@compmd/sandbox`), with the document it renders, the tools show what that view does: no text and no page of their own, since the page is the host's.

```ts
import { mountDevtools } from "@compmd/devtools";

const inspector = mountDevtools(panel, { view, document: { request } });
inspector.open({ request: processedAgain });   // when the host processes the document again
inspector.destroy();                           // stops observing the view
```

It has the CompMD Inspector's tabs, without the page. It observes the view from when it mounts, however long the view has been open: the host's page and each frame report what is live first, so the tree is whole. Its views worker processes the request the host gives for the Components, Data, Plain Markdown and tree tabs, and for the diagnostics the Console lists; a place in the text shows as text, with no text to select it in. It fills the element the host gives it, as the editor does. [`@compmd/vite`'s example](https://github.com/comp-markdown/compmd/blob/main/npm-packages/vite/README.md#the-example) opens it under its page on the dev server.

## The preview

The page of a document the writer edits in another editor, full window, with the CompMD Inspector behind a tab: a language server's preview ([editor support](https://github.com/comp-markdown/compmd/blob/main/docs/editor-support.md), decision 8). It has no text of its own: the server's events bring each change.

```ts
import { mountPreview } from "@compmd/devtools";

const preview = mountPreview(document.getElementById("preview"), {   // not the body: an origin's dialog goes there
  sandbox,                              // as the editor's
  events: "/events/notes.comp.md",      // `change` ({ text, line }) for each change; `reload` when what it reads changed;
                                        // `files` ({ paths }) when files it was served changed on disk
  files: new URL("/files/", location.href).href,   // where the project's files are, which `files`' paths name
  request: async () => (await fetch("/request/notes.comp.md")).json(),   // the request but its text
  registries: { registries: { "*": "/registry/" }, fetch: "host" },
  wikiLink: (target) => `/wiki/notes.comp.md?to=${encodeURIComponent(target)}`,   // where a wiki link leads; without it, one is text
  hostStyles: "http://127.0.0.1:<frames' port>/host-styles/",   // the host styles to choose the page's look from
});
preview.destroy();
```

**Links to other documents** work when the server gives each document's page at its path under `files`: a relative link is then that page's address, in the text and in a component. In host mode a link to a heading scrolls to it, and the reader's place in a page is kept in its history entry, so Back returns to it.

A bar over the page switches its colour scheme (the reader's, light or dark), and, in host mode (`sandbox: { page: "host" }`), **Show boxes** outlines each use's box. **`stylesheets` apply in both modes:** a frame's page links them, and a page in host mode, which is in the preview's shadow root where the host's own sheets don't reach, has them linked there. A built module the request holds empty is one the host's frames load themselves (`@compmd/vite`'s folder packs), so it isn't given as code. `@compmd/pack`'s test page (`compmd-pack dev`) is this preview too, in host mode, its server the pack's dev server.

## Host styles

The stylesheets a host might give a document's page, to see each component as each host would show it: **Reference** (the playground's own look), **GitHub-like**, **Documentation**, **Fancy**, **Terminal**, **Magazine**, **Hand-drawn** and **Unstyled**. The website's playground offers the same ones. Each is a file in `@compmd/devtools/host-styles/` (`<id>.css`; `HOST_STYLES` lists them, the reference first), which styles the document's text and sets the renderer's tokens, a box's controls' among them (`--compmd-control-*`; Unstyled keeps the renderer's). The layout of boxes and components stays the renderer's. Their colours are `light-dark()`, so they follow the colour scheme the preview's bar sets. They apply in a frame (`body > #page`) and in host mode's shadow root (`.host-body > .host-page`, the pane the page scrolls in and the page).

Given `hostStyles`, the folder's URL from the frames' origin, the preview's bar offers them under **Host style**. The page shows in the chosen one, after `stylesheets`, and so do its uses' frames in host mode. The choice is kept in a cookie: the language server and `compmd-pack dev` start on a new port each time, and a cookie is kept per host, not per port. A host that gives the page its own look leaves `hostStyles` out, and the preview offers none.

A site's Vite serves the folder with the package's plugin, on its dev server and in its build:

```ts
// vite.config.ts
import { hostStyles } from "@compmd/devtools/vite";

export default { plugins: [hostStyles("/host-styles/")] };
```

The language server's page builds them in and serves them from the frames' port, under `host-styles/`. `compmd-pack dev` serves them at `/@compmd-pack/host-styles/`, and the website at `playground/host-styles/`.

The first change opens the document with the request the server gives; each one after it is an edit, what changed between the two texts, which the worker processes and the page splices, as the editor's inputs. Once the page painted a change, it scrolls to the block that holds the line being edited (`View.scrollToLine`), and at once when only the line moved. `reload` asks for the request again and opens the document with it (`src/follow.ts`). The language server's page is `preview/`, a package of its own: it builds with `@compmd/vite` into `crates/lsp/preview/`, which the server embeds.

## How it works

- **Processing runs in a worker,** never in the text area's input handler, so each key press is painted first and the page follows it. The worker keeps the document open with [`@compmd/processor`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/wasm/README.md)'s `OpenDocumentJson`, so an edit inside a block processes that block, not the document. Its nodes carry origins, which the renderer's keys come from.
- **Each input is an edit.** The selection before the input is the range it replaced, so a cut or a paste is placed where the user made it. Backspace, Delete and undo change text outside the selection, so the range then also covers what changed (`src/edit.ts`). Edits made while the worker is busy go to it together, in order (`src/session.ts`).
- **Splices, not trees, cross to the frame.** The worker gives a splice per edit, as the processor's JSON text, and the editor passes it on unread with the text and its diagnostics. Only the page's frame holds the expanded tree, as the renderer's blocks.
- **The page renders in [`@compmd/sandbox`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/sandbox/README.md)**, as the host's options say (its strict frame, frame mode, by default), one view per document. The renderer applies each splice and renders only the blocks it replaced; its keys follow each splice's edit, so components keep their state through edits around them.
- **The hint line**, under the text and above the diagnostics, says what is at the caret and what it takes, from the processor's [positional hints](https://github.com/comp-markdown/compmd/blob/main/crates/processor/docs/positional-hints.md), with the diagnostic at the caret first and its fix. A param's value and a type name offer their values as buttons, which replace what is written, as a fix does. Each message to the worker carries the caret, so each answer brings the hint at it; a caret that moves without an edit asks for the hint alone, once the worker is free (`src/session.ts`, `src/hint.ts`).
- **Diagnostics** are listed under the text, each with its code, place and message; clicking its place selects its range in the text. A diagnostic that suggests a name or a token has a button that makes its fix, as an edit.
- **Inputs:** a bar over the tabs lists the document's inputs, each with a control by its type. Changing one there, or through the page (an input component's `set`), opens the document again with the new value.
- **Links to the text:** a link in the page to a text fragment (`#:~:text=`, spec §2.3) selects that passage in the text, or says it isn't there any more (`src/fragment.ts`). With text selected, and `shareLink` given, "Copy link to selection" copies the link it makes. A link to another site opens in a new tab: only the reader's own clicks open one, since a component may not navigate (spec §15).
- **Packs from a registry:** with `registries`, the worker asks which packs the document imports that its request lacks, once typing pauses, and resolves them with `@compmd/registry`'s `resolvePacks`, kept in Cache Storage. Until they arrive the document renders with what it has; when they do, it opens again, and their built modules reach the sandbox as checked code (`src/processing.ts`, `src/worker.ts`).
- **The look** (`src/devtools.css`): the text and the page as two sheets on a desk, light and dark, in the system's fonts. The handle between them drags, or moves with the arrow keys; Home and End fold a side away, and the browser remembers where it was (`src/split.ts`). On a narrow screen the sheets stack.

## The tabs

The editor has two tabs (decision 8): **Page**, the document rendered, which stays mounted under the other, with its state; and **CompMD Inspector**, which holds the views as tabs of its own, in this order (`src/tabs.ts`), with the Console docked under them. Given a `packIndex`, a third, **Packs**, lists [a pack index](https://github.com/comp-markdown/compmd/blob/main/docs/pack-index.md)'s packs by category, with a filter: each with its picture (or its first components' names), its summary, **Open demo**, which the host opens (the playground goes to the demo's `?pack=`), and **Copy import**, the frontmatter that imports its components; a built-in pack has neither (`src/PacksView.svelte`). The inspector alone, with no page, shows the Inspector.

- **Plain Markdown:** what a plain CommonMark and GFM renderer shows (spec §14), in a frame without scripts.
- **Parse tree** and **Expanded tree** (spec §12): JSON that folds, two levels open. A second worker makes these views from the current text while one of their tabs is open (`src/views.ts`).
- **Data:** what the frontmatter gives the render: its fields, each data import with what was loaded, the inputs, the settings.
- **Components:** those the document defines and those it uses, each line selecting it in the text, and those it could use.
- **Sandbox:** the page's windows as a tree, from the host's page down to the frames its frames make, each with its level, its network, what it renders and its last render's time, the components mounted in it with how long they took to mount and update, and its fallbacks (`src/frames.ts`).
- **Messages:** the sandbox's protocol on a timeline, a lane per frame, each message's copy opening as the trees do (`src/messages.ts`).
- **Console**, not a tab but a drawer under the Inspector's views, whichever shows, as a browser's developer tools dock theirs: its bar shows or hides it (as Esc does in the Inspector), and its top edge drags, or moves with the arrow keys (`src/drawer.ts`). It lists what went wrong, newest last: each change's diagnostics when they change, what the editor couldn't do (a pack it couldn't fetch), and, from the sandbox's observer, each component that shows its fallback with why (W118, W121, `not-here`), each `set` the sandbox refused, each frame it stopped (`src/console.ts`). Under the list, an input evaluates a CEL expression in the document, as a browser's console evaluates JavaScript (*Evaluating in the Console*, below).

The Console, Sandbox and Messages tabs read [the sandbox's observer](https://github.com/comp-markdown/compmd/blob/main/npm-packages/sandbox/README.md#observing-a-view), which the tools start with each page: frames report what happens in them, so the tabs mark what a frame reported as that frame's, since code of its level could have changed it ([the accepted risk](https://github.com/comp-markdown/compmd/blob/main/docs/devtools.md#the-accepted-risk)), and show everything a frame sends as text, never as markup or a link (O1). A component's time is its mount's and its updates' calls: a React component's mount schedules its render, so the frame's own render time includes the rest.

## Evaluating in the Console

Write an expression of the CompMD CEL profile (spec §8.2), without its parentheses, in the input under the Console's list: `md.doc`, `md.data.sales.size()`, `md.data.sales.filter(s, s.region == md.input.region)`, `md.today()`.

- **Its scope** is the document's, as its body sees it at the top level: `md.doc`, `md.data` with what was loaded, `md.input` with the inputs' values the page shows, `md.version`, `md.lang`, `md.tz`, and the `md.` functions at the render's time. Not what an `each` binds or a definition's params, which a place in the text has.
- **The input's tooltip** says where the language is described: the spec's [section 8.2](https://compmd.dev/spec/#82-expressions), the profile with its variables and `md.` functions, and [CEL by example](https://celbyexample.com/) for CEL itself.
- **Enter** evaluates it, **Shift+Enter** adds a line, and **↑** and **↓**, on the first and the last line, go through the expressions evaluated before, back to what was being written.
- **Its value** shows under it as a tree, as the Data tab shows data. **An error** is F024 with its message, the expression shown with `^` under the column it is at: a syntax error, a name, field or function the document doesn't have (with the nearest one it has), a type that doesn't fit, an evaluation error such as a division by zero, or the work budget spent. Each stays in the list with its time, among the rest.
- **Where it runs:** the views' worker opens the document as it is now, with `@compmd/processor`'s `evaluate`, which checks the expression against the document's types as an expression in it is checked, evaluates it within the same work budget, and changes nothing; then frees it. Expressions wait for the worker in order, before the tabs' views. The inspector has the same input, on the request the host gives.

## Testing a host's documents

`@compmd/devtools/testing` has what a host's tests use to check its documents as the tools process them: `Processing`, which the tools' worker runs; `fixOf`, a diagnostic's fix as an edit; and `parseFragment` and `findPassage`, the passage a text-fragment link names. The playground's tests use them on its documents.

## Commands

`@compmd/processor`, `@compmd/render`, `@compmd/registry` and `@compmd/sandbox` must be built first (`pnpm -r build` from the root does them all).

```sh
pnpm build   # dist/ with rolldown: the Svelte compiled in, the workers beside the code, the other packages left to the host
pnpm lint    # eslint, tsc, and svelte-check for the .svelte files
pnpm test    # edits, the session, the editor's loop, the processing, the views, the observer tabs and the Console's input, in happy-dom
```

The inspector's browser tests are `@compmd/vite`'s, on its example's dev server, in Chrome and WebKit, in both page modes; the editor's are the playground's; the preview's are `preview/`'s (`pnpm --dir preview test`), in Chrome and WebKit, the language server's routes played by the test.

The build is rolldown's, not Vite's: Vite's library build marks a worker's URL to be ignored, which a host's bundler then never builds.

## Stable surface

What this package keeps from one minor version to the next ([compatibility](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)): the entry points below, and the functions and types each exports, as its type declarations list them. Anything else, its files outside `exports` included, is internal.

- `@compmd/devtools`: the editor and the inspector (`mountDevtools`), the preview (`mountPreview`) and the host styles' list.
- `@compmd/devtools/testing`: what a host's tests use to check its documents as the tools process them.
- `@compmd/devtools/vite`: `hostStyles`, the Vite plugin that serves the host styles and writes them in a build.
- `@compmd/devtools/host-styles/*`: the host styles' stylesheets, `<id>.css`.

## License

[Apache 2.0](https://github.com/comp-markdown/compmd/blob/main/npm-packages/devtools/LICENSE). Copyright © 2026 Hakan Serce.
