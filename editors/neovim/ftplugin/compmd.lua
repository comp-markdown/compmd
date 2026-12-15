-- A CompMD buffer is highlighted by its parser, once `:TSInstall compmd` has installed it. Neovim caches the folders it
-- searches for runtime files, and a first install creates `parser/` after startup, which it doesn't search until
-- 'runtimepath' is set again: so when no parser is found, it is looked for once more after that.
if not pcall(vim.treesitter.start) then
  vim.o.runtimepath = vim.o.runtimepath
  pcall(vim.treesitter.start)
end
