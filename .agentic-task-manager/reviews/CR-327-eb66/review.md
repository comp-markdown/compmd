+++
id = "01a24592-b1c4-778c-ba52-0c8d06deeb66"
number = 327
title = "Types named for what their data is, across the codebase"
status = "approved"
tasks = ["CMD-587"]
author = "claude:b9a31f8c"
reviewers = []
created = 2026-12-05T09:39:31Z
updated = 2026-12-05T09:39:59Z
+++

Every type named for what happened to it is renamed for what its data is, as `AGENTS.md`'s *Types are concrete nouns* says. Renames were made from each definition outwards, with the compiler and the type checkers finding every use. Nothing else changed.

## What to check

- **The rule** (`AGENTS.md`, Code quality; `docs/code/rust.md`): the typestate exception covers a state used only as a type parameter, zero-sized or holding the state's own data. So the processor's stages, `Processor<Parsed>` … `Processor<Expanded>`, keep their names, as decided.
- **The public API changes** (breaking, each with a 0.17.0 line in its README):
  - `compmd` (processor): `host::MissingResources`, `host::PendingResources`, `host::RemoteResponse`, `expanded::CodeRendererUse`, `expanded::PendingUse`, `components::ListedComponent`, `components::NameUse`, `values::KnownParam`, `frontmatter::WrittenFrontmatter`, `hints::DefinitionSite`
  - `compmd-host`: `ResolvedPacks`, `MissingPack`, `DeniedPack`; `compmd-project`: `TranslatedConfig`; `compmd-pack-types`: `InvalidInput`
  - `@compmd/processor`: `ProcessOutput`, `MissingResources`, `PendingResources`, `RemoteResponse`, `EvaluationResult`
  - `@compmd/host`: `MissingPack`, `ResolvedPacks`; `@compmd/registry`: `ListedPack`, `ResolvedRequest`
  - `@compmd/render`: `MountedComponent`, `MountedNodes`, `RefusedImage`, `BlockKeys`; `@compmd/sandbox`: `ObserverEntry`, `CompiledModule`
  - `@compmd/pack`: `MountedComponent` (re-exported), `InstalledManifest`; `@compmd/blog`: `RenderedPost`, `RequestSettings`, `PostLocation`; `@compmd/devtools`: `PackFetchReport`
- **Internal renames** (`ffe2a1c` the language server; `c7a06b5` the other crates; `9cc2016` the TypeScript packages, tools and website): each new name should say what the value holds. The sandbox's former `Observed` is `ObserverEntry`, since `Observation` was taken.
- **The index builder's** test registry type `Served` is `ServedVersion` (`compmd-index` 6cb7769, unpushed; pointer in `eb57165`).

## Left as they are

- Nouns that read as participles but aren't (`Rendering`, `Listing`, `ObservedEvent`).
- Enum variants such as `ImportVisibility::Kept`, `Job::Indexed`, `Stage::Validated`: the rule names types, not variants. Say if variants should follow.

## Checks

`cargo make ci` green (376 s); every package builds, lints and tests; the index builder's lint and 28 tests pass.
