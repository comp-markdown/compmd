+++
id = "01a21664-2610-712b-82ec-6821ae7f161a"
number = 165
title = "Known packs from registries, and auto-import from them"
status = "approved"
tasks = ["CMD-430"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-26T05:46:31Z
updated = 2026-11-26T06:13:48Z
+++

Known packs from registries, and auto-import from them (the language server's decision 7, Q2). This is part 3 of task 8.

## What changes

- **The processor** has `Packs::known() -> Vec<KnownPack>`, empty by default. A `KnownPack` is a release with its `package.json` description. Packs in memory list theirs, and `Rc` and `WithPending` pass the call on.
- **compmd-project:** `PackFolders::known` lists the folder and installed packs, each with its description.
- **compmd-host:**
  - `ChainedPacks::known` lists each source's known packs, leaving out a pack an earlier source has releases of, as `releases` does.
  - `Client::search`, `search_path`, `searched` and `PACK_KEYWORD` cover npm's `/-/v1/search` for a scope's packs with the keyword `compmd-pack`.
  - `FolderCache::packs_in` lists a scope's packs the cache kept, for when the network is off.
  - `Options::registry_of_scope` gives a scope's registry.
  - `LocalRegistry` answers each scope's search.
- **The language server:**
  - `suggested_packs.rs`: a worker's suggested scopes are CompMD's, then the project's `editor.suggest`, then the writer's `compmd.packs.suggest`, each once.
  - The fetch thread lists each scope from its registry's search, or from the cache with the network off or when the search fails, then resolves each listed pack's latest release.
  - Each scope is searched once a session, however many documents suggest it.
  - A scope the configuration names no registry for is searched on npm. The design didn't say, and I chose npm.
  - `pack_components` reads the known packs of the project, then of the suggested source, with each component's signature and its pack's description. Completion shows them as the item's documentation.
  - The import quick fix offers the same list.
  - Changing the writer's scopes asks every open document again.
  - The design's decisions 5 and 7 say how `known` came out. A source can't process itself (the processor takes `'static` packs), so the server reads the exported components.

## Not in this task

Choosing a suggested `@comp-markdown` pack the site can't load gets CMD-429's warning, question and fix. For a pack of another scope the configuration doesn't name, the import stays F026, with no fix to add its registry. Q4 says F026 should offer that fix, but neither this task nor CMD-429 builds it.

## Check

- Server tests against the local registry and its search (`server/tests/suggested.rs`):
  - CompMD's pack offered with its import and documentation, with no configuration, and searched once for two documents;
  - the scopes in order, CompMD's, then the project's, then the writer's;
  - with the network off, the packs kept are offered and no registry is asked.
- Unit tests of the search, `packs_in`, `registry_of_scope`, `known` in each source and the chain, the scopes' order, and the components with their signatures.
- `traces_opening` in the server's tests now skips log lines about other things, such as a search the test registry can't answer.
- `cargo make --time-summary ci` passes, in 316 s.
