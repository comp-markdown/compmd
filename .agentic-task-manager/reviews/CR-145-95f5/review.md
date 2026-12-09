+++
id = "01a2142d-942c-73fd-9155-06cf633495f5"
number = 145
title = "The component reader: W104 for a document’s own components"
status = "approved"
tasks = ["CMD-415"]
author = "claude:89a77ee9"
reviewers = []
created = 2026-11-25T19:27:41Z
updated = 2026-11-25T19:38:49Z
+++

Task 3 of [the language server's design](docs/language-server.md#tasks) (decision 11, Q5): component analysis (spec §7.1, W104) in the processor, with a component reader in Rust, which `@compmd/vite`, the Developer Tools and the Playground now use.

## What changed

- **The processor** (`compmd::analysis`): a host trait, `ComponentProps` (a component's props from its language and code), given with `Processor::analysing(reader)` before resolving and kept for edits. `()` reads nothing, so without a reader nothing changes. W104 is checked in the Resolve stage, beside W105 (`resolve/load/analysis.rs`), for every loaded document's host-language components with a signature fence. The rules, messages and places are `@compmd/vite`'s `mismatches` and `placeOf`, ported, with its tests. Empty code (a component the host compiles elsewhere) is skipped.
- **`compmd-components`** (`crates/components/`): `ComponentReader`, on `oxc` 0.110. It reads a React component's default export's first parameter and a Svelte 5 instance script's `$props()`, with types from type literals, interfaces and aliases. `props.test.ts`' and `analysis.test.ts`' cases are ported, and the conformance case `resolve/fence-disagrees-W104` runs from its tests.
- **WebAssembly, as you chose:** a module of its own, `@compmd/processor/components` (`npm-packages/wasm/components/`, about 160 KB gzipped). The processor's module is unchanged in size, and its `process` and `Document` take a reader function. TypeScript: `process(request, { componentReader })`, `new OpenDocument(request, { componentReader })`, the `Props` types, and `readProps` from the new entry.
- **`@compmd/vite`** checks the listed packs with the reader, through the processor, and gives the check the trusted packs' real sources, which the request leaves empty. `analysis.ts` and `props.ts` are gone, and so is the `typescript` peer dependency. The same W104 lines come out (`app.test.ts`).
- **The Developer Tools' worker** loads the reader's module and opens documents with it, so the Playground reports W104 as you type (a page test in `playground/test/diagnostics.test.ts`).
- **The design** records the separate module (Q5); the docs and guides 20 and 22 no longer say no package reports W104.

## To check

- **The site's own pack had a real W104:** `stars` didn't declare `readonly`, which `Stars.svelte` takes (it was a build warning). Now that the Playground shows it in every document, the signature declares `readonly: boolean = false`.
- **Svelte without Svelte's compiler:** the reader takes the instance `<script>` from the text and ignores the markup, so a broken template (`<p>{</p>`) reads as a component without props; before, it was left unchecked.
- **`oxc` 0.110.0** is the version cached here and the one whose docs I read; 0.160.0 is out. An upgrade is a change of its own.
- `reader.rs` and the reader's binding run only as WebAssembly. They join `src/lib.rs` in coverage's ignore list, and `components.test.ts` covers them.

## Tests

Rust: the analysis' rules and placing, the reader (10 tests and a doctest), the conformance case. TypeScript: `components.test.ts` (the reader, `process` and an open document's edits), `@compmd/vite`'s 111, and the Playground's page tests. `cargo make ci` passes.
