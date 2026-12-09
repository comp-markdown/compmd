+++
id = "01a21444-dcc3-7507-a236-76bd9563a576"
number = 147
title = "@compmd/vite reads projects through compmd-project"
status = "approved"
tasks = ["CMD-414"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T19:53:07Z
updated = 2026-11-25T19:54:53Z
+++

Task 2 of [the language server's design](docs/language-server.md#tasks), Q3: `@compmd/vite` reads projects through `compmd-project`, in `@compmd/host`'s module (as you chose), so the plugin and the Rust hosts read a project with one implementation.

## What changed

- **`@compmd/host/project`** (new entry): `readConfig`, `configOf`, `holdsConfig`, `installedPacks`, `folderPacks`, `integrities`, `lockFileOf` and `rootOf`, over a host's file system, `{ text(path), isDir(path) }`. In Rust: `project.rs`, plain functions giving JSON, tested natively; `js_project.rs`, the WebAssembly exports over the JavaScript object, which runs only as WebAssembly and is left out of coverage, as the other bindings' entry points are.
- **`@compmd/vite`:**
  - `readConfig` calls the crate; `ConfigError`, the types, `isFolder` and `policyOf` stay.
  - `configOf` (now synchronous) and `holdsConfig` call the crate.
  - `findPacks` takes the installed and folder packs the crate finds, then reads each for the bundle with `pack-folder`, which stays TypeScript, as agreed.
  - `integrities` and `lockFileOf` call the crate. The plugin's TypeScript for those checks, the lock files and the `yaml` reading goes.
  - `config.test.ts` and `schema.test.ts` now run the crate's cases through the plugin.
- **`compmd-project`:** `PackFolders::folders(keys, …)`, which `listed` now calls, so the binding passes the folder keys the plugin read.
- **Loading the module:** in Node, `@compmd/host/project` loads it the first time it is used, through `process.getBuiltinModule("node:fs")`, so the file has no Node import and stays a page's too. A page or a worker calls `init()` first (your choice; chapter 18 and the release notes say so). A `node` export condition on `@compmd/vite/config` didn't work: Vite resolved the plain entry in the guides' tests, as a user's SSR build might.

## To check

- **One difference:** a lock file's packages that aren't scoped (pnpm's own environment lock: `pnpm@12.14.0`) are no longer listed with their integrity, since the crate keeps only releases, and no pack is unscoped. `packs.test.ts` says so.
- `policyOf` stays TypeScript: it is a projection of a configuration already read, with no rule of its own.
- `@compmd/host`'s module is 660 KB raw now, the processor's policy types included; only builds and servers load it.

## Tests

The binding's 4 new Rust tests, `@compmd/vite`'s 111, and the guides' chapter 18 and 21 tests; `cargo make ci` passes.
