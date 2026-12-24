# compmd-project

Reading a [CompMD](https://compmd.dev/) project as its hosts do, one implementation for the language server, a command line, the Tauri plugin and `@compmd/vite` (as WebAssembly):

- `root_of`: a document's root folder, the nearest above it with a configuration, else the editor's workspace folder, else its own ([the language server](https://github.com/comp-markdown/compmd/blob/main/docs/language-server.md), decision 3).
- `config_of` and `read_config`: the configuration, `compmd.config.json` or `package.json`'s `compmd` object, checked as `@compmd/vite` checks it, and `Config::translated`, what the processor takes from it: its policy, the ambient packs and the origins.
- `PackFolders`: the installed packs and the folder packs as the processor's `compmd::host::Packs`, with their integrity from the lock file (`integrities`).

The crate does no I/O of its own: it reads through `ProjectFiles`, which `DiskFiles` implements with `std::fs`.

## Stable surface

What the crate keeps from one minor version to the next ([compatibility](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)): `root_of`; the configuration (`config_of`, `read_config`, `holds_config`, `Config` and what it holds, `TranslatedConfig`); the packs (`PackFolders`, `PackFolder`, `integrities`, `lock_file_of`, `Integrities`); the files (`ProjectFiles`, `DiskFiles`); and the errors `ConfigError` and `ProjectError`. Anything its API documentation doesn't show is internal. Its types that a minor version may add to are `#[non_exhaustive]`: a caller makes one with its constructor or `default()` and sets the fields it needs, and a `match` on such an enum has a `_` arm.

## Status

Released with CompMD's packages at the same version.

**Versions:**
- **1.1.0:** on the processor's 1.1.0; nothing else changed.
- **1.2.0:** the configuration's `embeds` (`Embeds`), `open` by default or `confirm`: with `open`, `Config::translated` gives CompMD's player and post packs their provider's origin when the configuration doesn't list them; on the processor's 1.2.0.
- **1.2.1:** nothing changed; released with `compmd-lsp` 1.2.1, whose Windows binaries start without the Visual C++ runtime.
- **1.3.0:** nothing changed; released with `compmd` 1.3.0, on the spec's version 1.2 (a component's state, in a file it writes), which also reads a GFM alert in a file with CRLF line endings as an alert.
- **1.4.0:** nothing changed; released with `@compmd/render` 1.4.0, whose box keeps its toolbar above a drawing's own layers, and `@compmd/registry` 1.4.0, whose listed packs' demos bring their files that aren't text.
- **1.5.0:** nothing changed; released with `@compmd/render` 1.5.0, whose zoomed box no longer stops a wheel's scroll short in WebKit, and `compmd-lsp` 1.5.0, which asks nothing about npm.
- **1.6.0:** nothing changed; released with `compmd-lsp` 1.6.0, whose preview follows links between documents and can be opened over SSH.
- **1.0.0:** on the processor's 1.0.0. `PackFolders` finds the library packs its installed packs need, installed where Node finds them (`PackFolders::libraries`), and gives the processor them as releases. `PackFolder::new` makes one, now that it is `#[non_exhaustive]`. From 1.0.0, a 1.x release only adds to what *Stable surface* names ([what 1.0 promises](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)).
- **0.20.0:** A permissive pack's `network` takes `https://*.example.com`, every subdomain of a host, and `https:`, every HTTPS origin, beside origins (spec §15), in a project's `compmd.config.json`: a wildcard is a whole first label, after `https://` only. Nothing else changed.
- **0.19.0:** the release's version; nothing else changed.
- **0.18.0:** the release's version; nothing else changed.
- **0.17.0:** Breaking: `Translated` is `TranslatedConfig`, named for what its data is.
- **0.16.0:** the release's version; nothing else changed.
- **0.15.0:** under the Apache License 2.0 from this version (MIT before). `Editor::object_types`, the configuration's `editor.objectTypes`: the JSON file of a host's object types, for an editor. `Config::basics`, whether every document gets `@compmd/basics`, the components the sandbox ships: `true` unless the configuration says `"basics": false`, as in `Config::default()`, and `Config::translated` lists the pack as ambient then. A `package.json` whose `compmd` object has a pack's keys (`document`, `languages`, `library`, `single`, `category`, `demo`, `preview`) describes a pack, and is no configuration (`holds_config`). Breaking, for Rust code: `Config` has a new public field, `basics`, and `Editor` one, `object_types`, so code that builds them with a struct literal adds them.
- **0.14.0:** the release's version; nothing else changed.
- **0.13.0:** the release's version; nothing else changed.
- **0.12.0:** the first version.
