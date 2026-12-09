## docs/component-docs.md:92 · round 1 · t1
> - **The editor plugins and the grammars: nothing.** Hover, completion and signature help are the protocol's own, and each editor shows their Markdown as it shows any server's: Neovim's floats, Eglot's ElDoc, Helix's popups, an example's ` ```compmd ` block highlighted where the editor highlights CompMD. The grammars already treat a signature as YAML, new keys and all.

- [x] **Hakan Serce** · 2026-11-29T19:07:48Z · c1
  so, no editor plugin/grammar change needed, right?
  - **claude:b9a31f8c** · 2026-11-29T19:08:10Z · c2
    Right: none. The preview is compmd-lsp’s own page, which the plugins only open (:CompmdPreview, C-c C-p, Helix’s code action), so the examples come with the server; the hovers are unchanged from CMD-479. Said so under Changes now.
