# compmd-components

The component reader of [CompMD](https://compmd.dev/): what a host-language component takes, read from its source with [oxc](https://oxc.rs/), for component analysis (spec §7.1, W104).

- **React** (JSX, TSX): the default export's first parameter, the names it destructures and a `...rest`, or the props a type literal, an interface or a type alias of the file lists.
- **Svelte 5**: what the instance `<script>` gives `$props()`, the same way.
- **Types**, where TypeScript states one a signature's type can be checked against: `string`, `number`, `boolean`, string literals and their unions, and a slot's `ReactNode`, `ReactElement`, `JSX.Element` or `Snippet`.

It reads what the source states, and guesses nothing: a component whose props it can't read is left unchecked. `ComponentReader` implements the processor's `compmd::analysis::ComponentProps`:

```rust
use compmd::{Ambient, ParseOptions, Processor};
use compmd_components::ComponentReader;

let resolved = Processor::new("a.comp.md", text)
    .parse(&ParseOptions::default())
    .analysing(ComponentReader)
    .resolve(files, packs, &Ambient::default());
```

`@compmd/processor/components` is the same reader as WebAssembly.

## Stable surface

What the crate keeps from one minor version to the next ([compatibility](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)): `ComponentReader`, the processor's `ComponentProps` for JSX, TSX and Svelte 5. Which props it reads from a component may grow in a minor version, as it learns to read more of what a source states. Anything its API documentation doesn't show is internal.

## Status

Released with CompMD's packages at the same version.

**Versions:**
- **0.16.0:** the release's version; nothing else changed.
- **0.17.0:** the release's version; nothing else changed.
- **0.18.0:** the release's version; nothing else changed.
- **1.1.0:** the release's version; nothing else changed.
- **1.2.0:** the release's version; nothing else changed.
- **1.2.1:** nothing changed; released with `compmd-lsp` 1.2.1, whose Windows binaries start without the Visual C++ runtime.
- **1.3.0:** nothing changed; released with `compmd` 1.3.0, on the spec's version 1.2 (a component's state, in a file it writes), which also reads a GFM alert in a file with CRLF line endings as an alert.
- **1.4.0:** nothing changed; released with `@compmd/render` 1.4.0, whose box keeps its toolbar above a drawing's own layers, and `@compmd/registry` 1.4.0, whose listed packs' demos bring their files that aren't text.
- **1.5.0:** nothing changed; released with `@compmd/render` 1.5.0, whose zoomed box no longer stops a wheel's scroll short in WebKit, and `compmd-lsp` 1.5.0, which asks nothing about npm.
- **1.6.0:** nothing changed; released with `compmd-lsp` 1.6.0, whose preview follows links between documents and can be opened over SSH.
- **1.0.0:** the release's version. Its types that a minor version may add to are `#[non_exhaustive]`. From 1.0.0, a 1.x release only adds to what *Stable surface* names ([what 1.0 promises](https://github.com/comp-markdown/compmd/blob/main/docs/compatibility.md)).
- **0.20.0:** the release's version; nothing else changed.
- **0.19.0:** the release's version; nothing else changed.
- **0.15.0:** the release's version, under the Apache License 2.0 from this version (MIT before); nothing else changed.
- **0.14.0:** the release's version; nothing else changed.
- **0.13.0:** the release's version; nothing else changed.
- **0.12.0:** the first version.
