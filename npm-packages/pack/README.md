<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/comp-markdown/compmd/main/branding/compmd-dark.svg">
  <img src="https://raw.githubusercontent.com/comp-markdown/compmd/main/branding/compmd-light.svg" alt="CompMD" width="200">
</picture>

# @compmd/pack

Everything a [CompMD](https://compmd.dev/) pack would otherwise copy into itself: `compmd-pack` builds a pack, checks it before it is published, runs its tests and serves its test page, and two small modules help write and test its components. A pack holds only what is its own: its components, their signatures, a document to try them in, and their tests. Upgrading this package updates the build, the checks and the test page of every pack. The design is [writing a pack](https://github.com/comp-markdown/compmd/blob/main/docs/writing-a-pack.md).

**Website:** [compmd.dev](https://compmd.dev/), with the spec and a playground to try CompMD in.

`npm create @compmd/pack` writes a pack on it ([`@compmd/create-pack`](https://github.com/comp-markdown/compmd/blob/main/npm-packages/create-pack/README.md)). It shares its version with the other `@compmd` packages.

**Versions:**
- **1.1.0:** a library pack's version is its author's (the companion's version 1.1, section 5): the build no longer writes its library's version into its `package.json`, and the check no longer asks for it, but checks that its library is installed.
- **1.2.0:** the release's version; nothing else changed.
- **1.2.1:** nothing changed; released with `compmd-lsp` 1.2.1, whose Windows binaries start without the Visual C++ runtime.
- **1.3.0:** the test page gives a use's state files (a writable file param, spec §7.4) a place to save, in the page's memory: its uses are in `edit`, and `@compmd/pack/test-page`'s `savedFiles()` gives what each saved, for a pack's browser tests; nothing is written to the pack's folder. The build turns a CommonJS library's `require` of a runtime or a shared library pack into an import, since a frame has no `require`: Excalidraw bundles `use-sync-external-store`, which requires React.
- **1.4.0:** nothing changed; released with `@compmd/render` 1.4.0, whose box keeps its toolbar above a drawing's own layers, and `@compmd/registry` 1.4.0, whose listed packs' demos bring their files that aren't text.
- **1.5.0:** `@compmd/pack/test-page`'s `settled(page)` waits until the page's document has rendered: it could resolve while the page was still empty, before anything had drawn.
- **1.6.0:** nothing changed; released with `compmd-lsp` 1.6.0, whose preview follows links between documents and can be opened over SSH.
- **1.0.0:** on the sandbox's 1.0.0, whose frames speak the protocol's version 9; nothing else changed. From 1.0.0, a 1.x release only adds to what *Stable surface* names ([what 1.0 promises](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)).
- **0.20.0:** `compmd-pack preview` and `previewPack(pack, { port, host, document })` serve the test page built, which a pack's browser tests load: a built page has no dependency optimizer to reload it under a test. `@compmd/pack/test-page`'s `settled(page)` waits until the page's frames are in their boxes, and `clickIn(target)` clicks in a frame only once the frame sees the pointer, so a click just after a scroll doesn't go to the page under it.
- **0.19.0:** `draw`'s context has `open(param, how)`, `expand(on)`, `expanded` and `onExpanded(listener)`, by which a drawing follows its box going over the window or back without being drawn again (spec §7.4); the testing kit's `mountForTest` records `expansions` and `frames`, and `collapse()` puts an expanded box back. `compmd-pack dev --host [address]` serves the test page on the network, as `vite --host` does. A library pack publishes its types, an `index.d.ts` named in `exports`. A module imports a SoundFont (`.sf2`, `.sf3`) with `?inline`, in its build and in `compmd-pack test`.
- **0.18.0:** `compmd-pack build`, `test` and `dev` warn when `package.json`'s `compmd` names no `preview`: the pack index lists no pack without a picture. `servePack(pack, { document })` serves a page of the pack other than its demo, such as a smaller one a test times.
- **0.17.0:** a drawing wider than its column keeps its size: in a box the author didn't size (the renderer's `fit.sized`), `fitBox` never shrinks a drawing below its natural width (`naturalWidth`: an SVG's `max-width` or `width`, an image's own), and `draw`'s box scrolls it. `draw`'s context has `fallback`, the use's fallback as text, for a drawing that shows it (a caption). Breaking: `@compmd/pack/component` re-exports the renderer's `MountedComponent`, which was `Mounted`; `@compmd/pack/wrap`'s `Installed` is `InstalledManifest`.
- **0.16.0:** `@compmd/pack/test-page`'s `problemsOn(page)`, every error the browser logs on a page and its frames and every error nothing caught, for a pack's browser tests, where the test page's Console can't see a frame's; its `reported` lists what a component threw after it drew (W118). The test page has an icon of its own, so the browser asks for no `favicon.ico`. On the sandbox's 0.16.0.
- **0.15.0:** under the Apache License 2.0 from this version (MIT before). `compmd-pack dev` serves the Developer Tools' preview (`@compmd/devtools`, now a dependency), in host mode: the CompMD Inspector behind a tab, its Console listing the diagnostics and failures, **Host style** to see the demo in the host styles, data from the web once the reader allows its origin; saving the demo shows the change, and saving a data file opens it again. `@compmd/pack/test-page`'s `reported`, what the test page's Console says went wrong, for a pack's browser tests. `compmd-pack build` and `check` check `package.json`'s `compmd` object (the registry companion): its `category` one the companion names; its `demo` a published CompMD document of the pack, processed with the pack and the files it publishes, F028 left to the reader; its `preview` a published PNG, WebP or JPEG file of at most 200 KB (`MAX_PREVIEW_SIZE`). A component's box's language: `context.lang`, `draw()`'s render gets `lang` and draws again when it changes, and `mountForTest` takes `lang` and gives `setLang`. `DrawingSheet` is exported from `@compmd/pack/component`, for a plain component whose library writes `<style>` elements. On the sandbox's 0.15.0.
- **0.14.0:** `compmd-pack build` and `check` process the pack's document as a host would, its definitions' examples with it (spec §7.3): an error in an example fails the build, and a warning is reported. On the sandbox's 0.14.0.
- **0.13.0:** the release's version, on the sandbox's 0.13.0; nothing else changed.
- **0.12.0:** `package.json`'s `compmd` can be an object, `{ "document": "./index.comp.md", "languages": […] }`, and the build checks the pack's content languages, `compmd.languages` (the companion §2): each entry's `id` is a language one of the pack's renderers `renders`, its `textmate` grammar a published JSON file with a `scopeName`, its `treeSitter` grammar a published WebAssembly module, its `aliases` and `extensions` lists of strings and its `languageId` a string. On the sandbox's 0.12.0.
- **0.11.0:** the build's check covers a pack's data files and its definitions' images and links, reads `files` as npm does (the whole folder without it), and refuses a path that leaves the pack. `compmd-pack dev` queues rebuilds one after another, logs their errors instead of stopping, and follows added and removed files. On the sandbox's 0.11.0. Breaking, for packs: one that names a data file, an image or a link it doesn't publish fails its build.
- **0.10.0:** a component fits its box: `fitBox` and `fillBox` in `@compmd/pack/component`; `draw()` fits a drawing that is one SVG, `img` or `canvas` by the use's `object-fit` and `object-position`, draws again when they or the box's type change, with `fit` and `type` in its context, and keeps the styles of a drawing given as markup in a page that refuses inline styles; `mountForTest`'s `fit` and `setFit`; the test page lays each use out as in the page, with **Show boxes**. A pack of an npm package, which `npm create @compmd/pack -- --from` writes: its build writes the signature between the `compmd-pack:generated` comments from the package's types and says what changed, compiles a Svelte package's sources, and checks each module for what a strict frame refuses; `@compmd/pack/wrap` has the parts, for tools. The build checks that each font file the document declares is there and published, and warns of one with no licence beside it. On the sandbox's 0.10.0.
- **0.9.0:** the same as 0.8.0, on the sandbox's 0.9.0.
- **0.8.0:** the same as 0.7.1, on the sandbox's 0.8.0.
- **0.7.1:** the same as 0.7.0; its homepage and links name the website's new address, [compmd.dev](https://compmd.dev/).
- **0.7.0:** the same as 0.6.0, on the sandbox's 0.7.0.
- **0.6.0:** the same as 0.5.0, on the sandbox's 0.6.0.
- **0.5.0:** `draw` tells the page it is drawing (`context.busy`, spec §7.4) until the drawing shows or a newer one overtakes it, on a renderer that has `busy`; `mountForTest`'s `settled()` waits for what a component gave `busy` too.
- **0.4.0:** built modules minified in full, without the comments naming the files they were built from, and built for production whatever `NODE_ENV` says, so a TSX component built under a test runner loads in the frames.
- **0.2.0:** the first version.

## The command

A pack's scripts run it in the pack's folder:

```json
"scripts": {
  "build": "compmd-pack build",
  "dev": "compmd-pack dev",
  "test": "compmd-pack test",
  "prepublishOnly": "compmd-pack build && compmd-pack test"
}
```

| Command | What it does |
|---|---|
| `compmd-pack build` | Builds each module the pack publishes, then checks the pack as a host would (below). |
| `compmd-pack dev [--port <n>] [--host [address]]` | Serves the test page, the Developer Tools' preview (`@compmd/devtools`): `demo.comp.md`, rendered in host mode with the pack as a folder pack, each use in a strict frame of its own, laid out as in the page, with the CompMD Inspector behind a tab, its Console listing the diagnostics and failures; a switch between the reader's colour scheme, light and dark; **Host style**, the page's look chosen from the Developer Tools' host styles (the website playground's), which each use's frame follows too, kept for the next run; and **Show boxes**, which outlines each use's box. Data from the web loads once the reader allows its origin. Saving the demo shows the change; saving a data file opens it again; saving a source builds its module again, and the page reloads. Nothing of the page is written into the pack: a Developer Tools fix reaches it with `@compmd/pack`'s dependency. It listens on `localhost`; `--host` serves it on the network too, on every address or the one named, as `vite --host` does, to try the pack on a phone or another computer. |
| `compmd-pack preview [--port <n>] [--host [address]]` | Serves the same test page built, as the pack's browser tests load it: built with `vite build` into a temporary folder outside the pack, deleted when it stops, and served by Vite's preview server. Saving a file changes nothing: run it again. |
| `compmd-pack test [filter…]` | Runs `src/**/*.test.ts` in happy-dom, with no Vitest configuration in the pack. |

**What it builds.** The pack's document (`package.json`'s `compmd`) imports each component's built module, `./dist/<name>.js`, which is built from `src/<name>.ts` (or `.tsx`, `.js`, `.jsx`): one ES module, minified, with every library bundled in, but the runtimes the sandbox's frames provide (React, React DOM, Svelte; spec §7.6) and the library packs the pack names in `peerDependencies`, which packs share. Code splitting is off, so a library that loads parts of itself on demand stays in the one file, which a host that loads the module as text needs. The build adds each runtime a module imports to `peerDependencies`, at the version it was built with, and writes the licences of what it bundles to `dist/LICENSES.md`. A file the module holds is imported with Vite's `?inline`, as a base64 `data:` URL, since a strict frame fetches nothing: a font, an image, and a SoundFont (`.sf2`, `.sf3`), which Vite doesn't know as an asset of its own; `compmd-pack test` loads them the same way. A library pack (`"compmd": { "library": "dist/index.js" }`) is built from `src/index.ts`, which re-exports its library; its version is its author's. It publishes its types for the packs that import it: an `index.d.ts` beside `package.json`, named in `exports` (`{ ".": { "types": "./index.d.ts", "default": "./dist/index.js" } }`) and in `files`, with a test that assigns the module to `typeof import("../index.d.ts")`, so the lint fails when one changes without the other. A pack that imports it declares nothing of its own.

**What it checks.** That the document's `export.version` is `package.json`'s (F022 otherwise); that every file its documents name is there, and published by `files` (read as npm reads it, globs and folders, or the whole folder without it): what they import, their data files, their fonts' files, and the images and links in their definitions; that none of them leaves the pack; that each module is one file, with no chunk beside it; that the pack is under the 10 MB a host takes by default; that a library pack's library is installed; and, from `package.json`'s `compmd` object (the registry companion), that its `category` is one the companion names, its `demo` a published CompMD document of the pack that processes with the pack, and its `preview` a published PNG, WebP or JPEG file of at most 200 KB. Each problem says what to fix, and the build fails.

**A pack of an npm package.** A pack `npm create @compmd/pack -- --from <package>` wrote has a `compmd.wrap.json` ([wrapping an npm package](https://github.com/comp-markdown/compmd/blob/main/docs/wrapping-an-npm-package.md)). Its build writes the signature fence between the document's `compmd-pack:generated` comments first, from the package's TypeScript types (its own props only, never React's or the DOM's), kept to the props `params` lists, with `overrides` over them, and says what changed: a param added, one gone, one whose type changed, and a prop the package has that isn't a param. A param that went fails the build while the demo or the overrides still name it. Without the comments the fence is the author's: the build leaves it, and says where the types differ. A Svelte package's sources are compiled with the Svelte the frames provide, their CSS injected by the module. Then each module is checked for what a strict frame refuses: a URL of another origin, a worker, code made from text, WebGL. `@compmd/pack/wrap` has the parts, for tools.

**A library pack in the test page.** A pack that shares a library pack lists it in a `compmd.config.json` beside `demo.comp.md` (`{ "libraries": ["@kit/three"] }`): the test page reads it, with the pack added as a folder pack.

## Writing a component

`@compmd/pack/component` is bundled into the pack's module; it is a few KB.

```ts
import { component } from "@compmd/pack/component";

export default component<{ value: string }>((target, { params }) => {
  target.textContent = params.value;
  return { update: (next) => { target.textContent = next.value; } };
});
```

`component<Params>` types a plain component's params as its signature declares them. `context.scheme` is the colour scheme the page shows it in, and a change of scheme comes as an update; `context.lang` is its box's language, a BCP 47 tag, to write dates and numbers in (`draw()`'s render gets it as `lang`, and `mountForTest` takes `lang` and `setLang`); `context.fail(message)` is for a drawing that can't be made, found after `mount` returned (spec §7.4).

A component fits its box, and has no size params of its own. `fitBox(drawing, context.fit)` gives a drawing with an aspect ratio of its own (an SVG, an `img`, a `canvas`) the box's size, scaled and placed as the use's `object-fit` and `object-position` say; in a box the author didn't size (`fit.sized` false), never below its natural width, so a wide diagram overflows its box rather than shrink, text and all, and the box around it scrolls it. `fillBox(element)` is for a drawing with no ratio, sized in script from its box (a chart, a map): it fills the box, and what it drew last never counts as its size.

A library that writes `<style>` elements into what it draws (Observable Plot, Mermaid) is refused them in a strict frame. `draw()` keeps them for a drawing given as markup; a plain component takes them out of its drawing before inserting it, and gives their CSS to a `DrawingSheet`, which the page adopts: `const sheet = new DrawingSheet(target); sheet.replace(css, drawing)`, and `sheet.drop()` on `destroy`.

```ts
import { component, fitBox } from "@compmd/pack/component";

export default component<{ value: string }>((target, context) => {
  const code = target.appendChild(qrCode(context.params.value));   // an SVG with a viewBox
  fitBox(code, context.fit);
  return { update: () => fitBox(code, context.fit) };
});
```

A component that draws asynchronously, with a library that renders a diagram, uses `draw`:

```ts
import mermaid from "mermaid";
import { draw } from "@compmd/pack/component";

let drawn = 0;
export default draw<{ code: string }>(
  async ({ code }, { scheme }) => {
    mermaid.initialize({ startOnLoad: false, securityLevel: "strict", theme: scheme === "dark" ? "dark" : "default" });
    return (await mermaid.render(`mermaid-${String((drawn += 1))}`, code)).svg;
  },
  { role: "img", oneAtATime: true },
);
```

`render(params, { scheme, fit, signal })` returns an element, or SVG or HTML as text. A drawing that is one SVG, `img` or `canvas` is fitted in the component's box, which the document sizes (`width`, `height`, `aspect-ratio`), as its `object-fit` and `object-position` say. The newest params win: a draw a newer one overtakes is dropped (its `signal` aborted), and the last drawing stays until the next is ready. A draw that throws calls `context.fail` with its message, so the host reports W118 and shows the fallback until the next update. `role` gives the drawing a role, with the fallback's text as its label; `oneAtATime` runs one draw at a time per frame, for a library with one global configuration.

## Testing a component

```ts
import { mountForTest } from "@compmd/pack/testing";
import mount from "./mermaid.ts";

const chart = mountForTest(mount, { params: { code: "graph LR; A --> B" }, fallback: "A to B", scheme: "dark" });
await chart.settled();          // its draws are done
chart.update({ code: "graph LR; A -->" });
await chart.settled();
chart.failures;                 // ["Parse error on line 1: …"]
chart.target.textContent;       // "A to B": the fallback, until the next update
chart.setScheme("light");       // an update with the same params
chart.setFit({ mode: "cover", x: 0.5, y: 0.5 });   // as `object-fit=cover` on the use
chart.destroy();
```

`mountForTest` runs the component through `@compmd/render`'s component layer, as a host does, in the DOM `compmd-pack test` gives: `failures` are what it failed with, `sets` what it `set` (for the params named in `inputs`).

## Testing the test page

A pack's browser tests open its test page built (`previewPack`, as `compmd-pack preview` serves it) and read what went wrong with `@compmd/pack/test-page`, so they don't depend on how the Developer Tools lay the page out. A built page has no dependency optimizer, which on `dev`'s server may reload the page under a test when it finds a dependency late. `settled(page)` waits until the document has rendered and every frame is in its box. A test clicks in a component's frame with `clickIn(target)`, never with the element's own `click()`: Chrome routes a click into a frame by where it last presented the frame, so a click just after the frame moved (a scroll, which a click itself may cause) or got its place may go to the page under it instead. `clickIn` moves the pointer over the element until its own frame sees it there, then clicks:

```ts
import { previewPack, readPack } from "@compmd/pack";
import { clickIn, reported, settled } from "@compmd/pack/test-page";

const server = await previewPack(await readPack("."), { port: 4300 });
const page = await browser.newPage(); // a Playwright browser
await page.goto("http://localhost:4300/");
await settled(page);
expect(await page.evaluate(reported)).toEqual([]);         // the Console: the diagnostics now, each failure since it opened
await clickIn(page.frameLocator("iframe").first().getByRole("button", { name: "Play" }));   // a button in a component's frame
await page.getByLabel("Colour scheme").selectOption("dark");
await page.getByLabel("Host style").selectOption("magazine");   // HOST_STYLES' ids, from @compmd/devtools
await page.getByLabel("Show boxes").check();
```

The page renders `demo.comp.md`. A test that needs another page of the pack, such as a smaller one it times, names it: `previewPack(pack, { port: 4301, document: "test/two-diagrams.comp.md" })`. The build is in a temporary folder outside the pack, deleted when the server closes.

## Commands

```sh
pnpm install         # in the repository root
pnpm build           # the command and the modules into dist/
pnpm test            # reading, building and checking packs in Node; the helpers and the kit in happy-dom
pnpm lint            # eslint and the type check
```

The test page and the command run end to end in [`@compmd/create-pack`'s tests](https://github.com/comp-markdown/compmd/blob/main/npm-packages/create-pack/test/pack.test.ts), on packs it writes, in Chrome and WebKit.

## Stable surface

What this package keeps from one minor version to the next ([compatibility](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)): the entry points below, and the functions and types each exports, as its type declarations list them. Anything else, its files outside `exports` included, is internal.

- `@compmd/pack`: what `compmd-pack` runs (reading, building, checking, testing and serving a pack), for a tool that builds or serves packs itself.
- `@compmd/pack/component`: the helpers for writing a component (`component`, `draw`, `fitBox`, `fillBox`, `DrawingSheet`), bundled into the pack's module.
- `@compmd/pack/testing`: the kit for testing a component, `mountForTest`.
- `@compmd/pack/test-page`: what a pack's browser tests read on its test page (`settled`, `clickIn`, `reported`, `problemsOn`).
- `@compmd/pack/wrap`: the parts of making a pack of an npm package, for tools.
- `@compmd/pack/tsconfig.json`: the TypeScript configuration a pack's `tsconfig.json` extends.
- `compmd-pack`: the command; its commands and flags are part of the surface, as its `--help` lists them.

## License

Apache 2.0.
