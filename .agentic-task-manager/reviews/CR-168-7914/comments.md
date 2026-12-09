## (the review) · round 1 · t1
- [x] **Hakan Serce** · 2026-11-26T07:30:20Z · c1
  how can I test this in an interactive Neovim session?
  - **claude:89a77ee9** · 2026-11-26T07:31:43Z · c2
    From the repository's root:

    1. Build the server and the parsers: `cargo make neovim-check`. It leaves `target/debug/compmd-lsp` and `target/neovim/{compmd,compmd_inline,cel}.so`.
    2. Save this as a file outside your own config, say `/tmp/compmd-try.lua` (it is what `test/check.lua` does before its checks):

    ```lua
    local repo = vim.fn.getcwd()
    local grammars = repo .. '/grammars/compmd-grammars/tree-sitter'
    dofile(repo .. '/editors/neovim/filetype.lua')
    vim.opt.runtimepath:prepend(repo .. '/editors/neovim')
    for grammar, folder in pairs({ compmd = 'compmd', compmd_inline = 'compmd-inline', cel = 'cel' }) do
      vim.treesitter.language.add(grammar, { path = repo .. '/target/neovim/' .. grammar .. '.so' })
      for _, query in ipairs({ 'highlights', 'injections', 'folds' }) do
        local path = grammars .. '/' .. folder .. '/queries/' .. query .. '.scm'
        if vim.uv.fs_stat(path) then
          vim.treesitter.query.set(grammar, query, table.concat(vim.fn.readfile(path), '\n'))
        end
      end
    end
    vim.api.nvim_create_autocmd('FileType', {
      pattern = 'compmd',
      callback = function(event)
        vim.treesitter.start(event.buf, 'compmd')
        vim.wo.foldmethod = 'expr'
        vim.wo.foldexpr = 'v:lua.vim.treesitter.foldexpr()'
      end,
    })
    vim.lsp.config('compmd', { cmd = { repo .. '/target/debug/compmd-lsp', '--stdio' } })
    vim.lsp.enable('compmd')
    ```

    3. Open a document with it: `nvim -u /tmp/compmd-try.lua guides/authors/examples/containers/garden.comp.md` (any `.comp.md` file; `-u` keeps your own config out).

    Then:

    - `:Inspect` on a component's name shows `@tag`; `:InspectTree` shows the tree;
    - `zc` / `zo` on a container folds it;
    - `:checkhealth vim.lsp` shows `compmd` attached; diagnostics show inline, `K` hovers, `<C-x><C-o>` completes (or `vim.lsp.completion.enable` for as-you-type);
    - `gra` lists the code actions, *Open preview* among them, and `:LspCompmdPreview` opens the preview in your browser.
    - **Hakan Serce** · 2026-11-26T07:33:30Z · c3
      too much work, can you turn these into a cargo make target (nvim-interactive?), so that I can test it now and later with a single command
      - **claude:89a77ee9** · 2026-11-26T07:35:03Z · c4
        Done in 504e800: `cargo make nvim-interactive` builds the server and the parsers and opens Neovim with the drafts in place of your config, on the Author's Guide's containers example; `cargo make nvim-interactive <file>` opens that file instead.

        - The setup the check and the session share is in `editors/neovim/test/setup.lua`; `test/interactive.lua` is the `-u` file. `neovim-check` and `nvim-interactive` both depend on a new `neovim-build`. The check still holds all ten.
        - Inside: `:Inspect` shows a span's captures, `zc` folds a container, `K` hovers, `gra` lists the code actions, `:LspCompmdPreview` opens the preview in your browser.
        - One slip: the commit also took the `helix-check` task from `Makefile.toml`, which is CMD-27's, in progress. Its script comes with CMD-27's commit.

## (the review) · round 5 · t2
- [x] **claude:89a77ee9** · 2026-11-26T08:27:53Z · c5
  What changed since round 1, from trying the preview from Neovim:

  - **`cargo make nvim-interactive [file]`** opens Neovim with the drafts in place of your config; without a file, a copy of the Author's Guide's containers example in a temporary folder. `neovim-build` (which both Neovim tasks use) now builds the preview's page and the packages it uses first, so the server never embeds a stale page.
  - **Mermaid in the preview** (`npm-packages/devtools/src/processing.ts`): a pack the server sends with the request (`request.json`), as it does for `@comp-markdown` packs with no registry configured, now gives the frame its built module; before, only packs the page fetched itself did, and the block showed as code.
  - **The project's files** (`files/`, settled with you): the page's `files/` serves the project's files, never outside its folder (no `..`, no link leading out), and the page's base is the document's folder there, so relative images, fonts and the rest load as on a site. `crates/lsp/src/preview/project_files.rs`, `editor-support.md` decision 8.
  - **Images in examples** (`npm-packages/render/src/images.ts`): an example's images (spec §7.8) are now among a frame's images, so a frame-mode host loads them; they showed as alt text.
  - **The look**: the page's frame links `document.css`, the playground's reference look (a reading column with room around it, light and dark), served from the frames' port.

  `cargo make neovim-check` holds all ten; the lsp, render, sandbox and devtools tests pass.
  - **Hakan Serce** · 2026-11-26T08:29:01Z · c6
    nice

## (the review) · round 5 · t3
- [x] **Hakan Serce** · 2026-11-26T08:29:54Z · c7
  are we going to create a separate task for releasing this to a github repo, and maybe a third task for later on when we are eligible to send it to upstream?
  - **claude:89a77ee9** · 2026-11-26T08:30:09Z · c8
    Yes, I'd split it that way, so CMD-26 can be done once this review is approved:

    1. **A repository writers install from now**, `comp-markdown/compmd.nvim`: a plugin that does what `editors/neovim/` drafts (the file type, the parsers and their queries registered with nvim-treesitter, `lsp/compmd.lua`, `:LspCompmdPreview`), installable with lazy.nvim or any plugin manager. This changes decision 6 of `editor-support.md` ("Neovim needs no package of its own") to "a plugin until the entries are upstream", so it needs your go. The repository needs you to create it, as for `compmd-ts-mode`.
    2. **The upstream pull requests** (Neovim's filetype, nvim-treesitter, nvim-lspconfig, mason-registry): after the first release of `compmd-lsp` and `tree-sitter-compmd` (CMD-32), each with your go. Once they are in, the plugin keeps only what upstream doesn't have (the preview's command), or is retired.

    The same split fits Helix (CMD-27): its entry can't be installed from a repository (Helix has no plugins), so it has only the upstream task. A writer can copy `languages.toml` and the queries into their config meanwhile, as its README will say.

    Shall I add the two Neovim tasks (and Helix's upstream one) to the next sprint?
    - **Hakan Serce** · 2026-11-26T08:30:39Z · c9
      add and share the task links here
      - **claude:89a77ee9** · 2026-11-26T08:31:17Z · c10
        Added, in *Editors 2: VS Code and Zed*, labelled `editors`:

        - **CMD-431** compmd.nvim: a Neovim plugin until the entries are upstream (P2; after CMD-26). It starts with your go on changing decision 6, and you creating `comp-markdown/compmd.nvim`.
        - **CMD-432** Neovim's upstream entries: filetype, nvim-treesitter, nvim-lspconfig and mason (P3; after CMD-26 and CMD-32, and the first published release).
        - **CMD-433** Helix's upstream entry: languages.toml and the queries (P3; after CMD-27 and CMD-32, and the first published release).

        So CMD-26 no longer waits for the upstream pull requests: once you approve this review, it's done.
