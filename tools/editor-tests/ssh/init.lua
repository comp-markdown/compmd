-- The remote machine's Neovim: the plugin of this checkout, and the preview's port as the plugin's README gives it.
vim.opt.runtimepath:prepend('/plugin')
vim.lsp.config('compmd', { settings = { compmd = { preview = { port = 8437 } } } })
