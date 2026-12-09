+++
id = "01a21390-e912-716e-9deb-e90042fd75f0"
number = 141
title = "Pack settings by page in @compmd/vite"
status = "approved"
tasks = ["CMD-412"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T16:36:33Z
updated = 2026-11-25T16:49:25Z
+++

Implements [pack settings by page](docs/vite-per-page-config.md) (CR-137) in `@compmd/vite`.

## What to check

- **Finding a configuration** (`src/configs.ts`, decisions 1, 9):
  - Each folder under the root with `compmd.config.json`, or with a `compmd` object in `package.json`, has a configuration; `node_modules`, hidden folders, the build's output, the cache and `out` are left out.
  - A module gets the nearest configuration above it; the root's otherwise.
- **`loadApp(root, given, { folder })`**: reads that folder's configuration, with its folder packs relative to it (decision 3). Installed packs stay the app's. Nothing passes between configurations (decision 2).
- **The plugin** (`src/plugin.ts`):
  - Virtual modules (decisions 4, 8): one per configuration. The root's keeps `\0virtual:compmd`, the others are `\0virtual:compmd?config=<folder>`, chosen by the importer in `resolveId`.
  - One page, one configuration (decision 5):
    - In the build, `generateBundle` walks each entry chunk's static and dynamic imports. A page that reaches two virtual modules stops the build, naming the modules that import each.
    - In development, loading a virtual module checks whether a page already reaches another one, so the error shows in the page.
  - One bundle (decision 6), in `src/bundle.ts`:
    - `writePacksOf` copies each pack once. It compiles a pack's source components when any configuration doesn't trust it.
    - Frames are built once for each distinct `libraries` (`addFrames`, which reuses a build with the same hash).
    - With `out`, the manifest is the root's configuration's, with every pack the bundle holds.
  - One registry proxy (decision 7): `proxiedOf` unites the registries of the configurations that fetch through the host. A scope two configurations send to different registries stops the build.
  - Watching (decision 11): any `compmd.config.json` under the root, and a configuration folder's `package.json`, reloads the pages.
- **The example's second page, `example/readers/`:**
  - Its configuration lists the app's components without trust, and repeats the root's `deny`: with no inheritance, it has to.
  - The root's configuration now allows every origin, so each page's `allowedOrigins` differ.
- **Tests:**
  - Unit: finding configurations, the virtual ids, `twoConfigurations`, `proxiedOf`.
  - The example's build with both pages: one frames build, `Stars.tsx.js` compiled for the readers' frames.
  - Each page's request: trust, origins, and nothing of the root's listed packs on the readers' page.
  - The readers' page in Chrome and WebKit: `stars` in a frame, nothing mounted in the page.
  - `test/pages.test.ts`: a page reaching two configurations stops the build, and shows the error in the page on the dev server.
- **Docs:** the package README (a section, and an *Unreleased* line) and `docs/vite.md` point to the design.

`cargo make ci` passes.
