#!/bin/sh
# In the Neovim container: the LazyVim starter with its Markdown extra, which draws `.md` files with
# render-markdown.nvim, and compmd.nvim as its README says, in place of the bare Neovim's configuration.
set -eu
here=$(dirname "$0")
npm i -g @compmd/lsp
rm -rf "$HOME/.config/nvim"
git clone --depth 1 https://github.com/LazyVim/starter "$HOME/.config/nvim"
cp "$here/lazyvim.json" "$HOME/.config/nvim/lazyvim.json"
cp "$here/compmd.lua" "$HOME/.config/nvim/lua/plugins/compmd.lua"
nvim --headless '+Lazy! sync' +qa
nvim --headless '+lua require("nvim-treesitter").install({ "compmd", "markdown", "markdown_inline" }):wait(300000)' +qa
