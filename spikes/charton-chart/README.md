# charton in a pack: CMD-664's spike

A pack, `@spike/charton-chart`, whose `charton` component draws a ```` ```charton ```` block, charton 0.9.3's JSON spec
(a subset of Vega-Lite), with charton compiled to WebAssembly and carried in the pack's module. Its demo is a gallery of
49 charts, every kind the spec draws, each drawn live in the page at its box's size. The decision it informs is in
[docs/chart-library.md](../../docs/chart-library.md).

## Running it

```sh
cargo build --lib --release --target wasm32-unknown-unknown --manifest-path spikes/charton-chart/draw/Cargo.toml
pnpm --dir spikes/charton-chart embed
pnpm --dir spikes/charton-chart pack-dev
```

`pnpm --dir spikes/charton-chart gallery` writes `demo.comp.md` and `gallery/` again after a change to `gallery.mjs`;
`cargo test --manifest-path spikes/charton-chart/draw/Cargo.toml` draws every spec in `gallery/` natively.

## Findings

- **Size.** The spec engine (serde, the schema, every mark) is 2.0 MB of WebAssembly, about 400 KB gzipped, and 2.7 MB
  as the pack's module with the WebAssembly in base64. The heatmap alone was 540 KB (189 KB gzipped); the `chart` pack
  with Plot is 317 KB (102 KB gzipped).
- **It runs in the strict frame**, offline, with no change to the sandbox: the SVG uses presentation attributes only.
- **Every chart draws**, but some not as asked: `color` on `bar` and `area` without `stack` draws the series side by
  side or over each other rather than stacked; a `rule` with only `y` draws short vertical marks, not a line across;
  category labels are thinned on narrow charts (Jan, Mar, May).
- **Its look is its own**: a white background and dark text whatever the page's colour scheme, unless the spec says
  `theme: dark`.
