+++
id = "01a2140c-b26c-7457-b704-86e791f374b0"
number = 144
title = "compmd-project: reading a project, natively and as WebAssembly"
status = "approved"
tasks = ["CMD-413"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T18:51:46Z
updated = 2026-11-25T18:56:25Z
+++

`compmd-project` (`crates/project/`), task 1 of [the language server's design](docs/language-server.md#tasks): reading a project as its hosts do.

## What it has

- **`ProjectFiles`**, the trait every read goes through (a file's text, whether a path is a folder), with `DiskFiles` on `std::fs`; the crate does no I/O of its own, so a WebAssembly host passes its functions in (CMD-414).
- **`root_of`** (decision 3): the nearest folder above the document with `compmd.config.json` or `package.json`'s `compmd` object, else the deepest workspace folder that holds it, else its own folder.
- **`config_of` / `read_config`**: the configuration, with the same checks and the same messages as `@compmd/vite`'s `readConfig`. `config/tests.rs` ports `config.test.ts` case by case, so the two readings are held to one text. **`Config::translated`** is `policyOf`: the processor's `Policy`, the ambient packs, the origins.
- **`editor.suggest`** (Q2): in both readers, the schema, and the configuration's reference (chapter 21's test asks for a section for every schema key).
- **`PackFolders`**: the installed packs (the root's scoped dependencies in `node_modules` that are packs) and the folder packs the configuration lists, each as the processor's `compmd::host::Packs`, reading files lazily; with each release's integrity from `pnpm-lock.yaml` or `package-lock.json` (`integrities`).

## Choices to check

- **`url`** (2.5.9) for origins and registry URLs, as you chose: WHATWG URLs, so the crate and JavaScript's `URL` agree on normalization (lowercased hosts, default ports, IDNA).
- **Ranges** are the processor's (`semver::VersionReq`), not npm's: a `version` or `deny` range the processor couldn't match is refused here.
- **One type for both sources** (`PackFolders::installed` and `::listed`) instead of the design table's `FolderPacks` and `InstalledPacks`: the two differ only in how they are found.
- **Left for CMD-414**, which moves `@compmd/vite` onto the crate: the bundle's walk over what a pack's documents reach, `maxPackSize`'s refusals (which need a pack's size), the listed-but-not-installed and version checks of `loadApp`, and the lock file's "no integrity" warning. The processor's `Packs` reads files lazily, so the editor needs none of them.
- **`publish = false`** until the language server's release, the first published crate that depends on it; CMD-32 now says to publish it then.
- **WebAssembly:** `cargo make wasm` builds the crate for `wasm32-unknown-unknown` too, so the build stays checked until CMD-414 uses it.

## Tests

50 unit tests and 4 doctests, in memory, and one against `@compmd/vite`'s example app on disk (its installed packs, its folder pack, its policy and ambient pack). `cargo make ci` passes.
