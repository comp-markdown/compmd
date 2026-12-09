## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-12-03T05:08:17Z · c1
  How do I test this? Add testing steps interactively on Zed.
  - **claude:b9a31f8c** · 2026-12-03T05:24:00Z · c2
    Added in 04d2f5e. `cargo make zed-check` checks it without Zed (the Rust tests, the wasm32-wasip2 build, every query compiled with its captures). `cargo make zed-interactive` opens Zed on a sample workspace whose `.zed/settings.json` names the local compmd-lsp, and prints the steps: once, `zed: install dev extension` and `editors/zed`; then what to see in `notes.comp.md` (colours, the diagnostic on `missing`, hover, outline, *Open preview*). The README has the same under *Check* and *Try it*. (Makefile.toml in that commit also has the VS Code tasks, for CMD-25.)
