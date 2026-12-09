+++
id = "01a213af-d4d8-7029-9c49-575a9d501661"
number = 143
title = "The Playground as a page of the website"
status = "approved"
tasks = ["CMD-410"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T17:10:20Z
updated = 2026-11-25T18:07:01Z
+++

The Playground as a page of the website's build, on per-page pack settings (CMD-412). It keeps `playground/compmd.config.json`, so the site's `app/` is strict there.

## What to check

- **The site's build** (`website/vite.config.ts`):
  - `playground/index.html` is one more input.
  - `worker.format: "es"` and `optimizeDeps.exclude` of `@compmd/devtools`, for the tools' workers.
  - CORS on the dev and preview servers, for what the opaque-origin frames load.
  - The proxy to a second dev server is gone.
- **Gone:**
  - the Playground's `package.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `eslint.config.js` and `.gitignore`;
  - `website/playground` from the workspace and the lockfile;
  - its part in `scripts/assemble.ts`. That step deleted `dist/playground/` before copying the old build in, so it would have wiped the page the site now builds.
- **Moved:**
  - `frame.css` to the site's `public/playground/`, still at `/playground/frame.css`;
  - the Playground's dependencies to the site's `package.json`;
  - its unit and page tests to the site's Vitest projects (the unit project with `compmd()`, so `virtual:compmd` is the Playground's own configuration);
  - `pnpm bench` to the site, on the site's build;
  - `pnpm packs` (minimermaid) before `dev` and `build`.
- **Two plugin fixes this surfaced:**
  - `@compmd/vite`, a relative base (`./`) with a page in a folder: the origin was `import.meta.env.BASE_URL + "compmd/"`, which the browser resolved against the page, `/playground/compmd/`, while the bundle is at `/compmd/`. A build with a relative base now finds the bundle from the module's own file, `new URL("../compmd/", import.meta.url)` (`upToRootOf`, unit-tested). Development and absolute bases are as before. The books' PDFs, whose pictures are taken from the built Playground, showed it.
  - `@compmd/sandbox/build`'s libraries, and the plugin's check that one is installed: found in the nearest `node_modules` above the root, as Node finds them (`packageFolderOf`), not only `<root>/node_modules`. A workspace hoists them, and the Playground's page tests build with the Playground's folder as root.
- **`scripts/check.ts`:** one frames build for the whole site, no longer one per app.
- **Docs:** the site's README and design, the Playground's README (its commands are the site's).
- **The blog folder** (`website/blog/`) has a configuration of its own, which its modules now get. No site page there imports `virtual:compmd`, so nothing changes.

`cargo make ci` and `cargo make site` pass. In Chrome, `pnpm --dir website dev` alone serves `/playground/` and the landing page, with no errors and no 404s, and so does the built site.
