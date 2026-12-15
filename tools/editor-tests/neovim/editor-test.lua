-- The editor test (tools/editor-tests/README.md, decision 7): what xdotool types arrives as typed. Neovim copies a
-- line's indent to the next (`autoindent`), and a file type's indent rules and comment leaders (a Markdown list's `-`)
-- add to it. Defined in plugin/, after the file type plugins' own autocommand, so it runs after them.
vim.o.autoindent = false
vim.api.nvim_create_autocmd('FileType', {
  callback = function()
    vim.bo.autoindent = false
    vim.bo.smartindent = false
    vim.bo.indentexpr = ''
    vim.opt_local.formatoptions:remove({ 'r', 'o' })
  end,
})
