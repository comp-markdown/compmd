-- A drawn `.md` buffer's tree-sitter highlighting: Neovim's own, but its `markdown` (block) query without the
-- `conceal` and `conceal_lines` it sets on a code block's fences and language. The drawing sets `conceallevel` 2 for
-- its own marks, at which Neovim would hide those lines, on the cursor's line too, and Neovim has no switch for one
-- buffer, so the block query is given to the highlighter without them. The `markdown_inline` query is left as it is:
-- the inline markup it hides (`**`, a code span's backticks, a link's address) is what `concealsMarkdown` tells the
-- server, which pads a table's cells as they are shown. `vim.treesitter.highlighter.new` with `queries` isn't a
-- public API; the plugin's check fails when it changes.

local M = {}

--- Neovim's `markdown` highlights query, from the files it reads it from, without its `conceal` and `conceal_lines`
--- directives.
function M.block_query()
  local parts = {}
  for _, file in ipairs(vim.treesitter.query.get_files('markdown', 'highlights')) do
    local text = table.concat(vim.fn.readfile(file), '\n')
    table.insert(parts, (text:gsub('%(#set!%s+conceal[_%a]*%s+"[^"]*"%)', '')))
  end
  return table.concat(parts, '\n')
end

--- Highlights `buffer` with the block query without its conceals, when it is highlighted by Neovim's Markdown parser:
--- a buffer tree-sitter doesn't highlight is left as it is.
function M.start(buffer)
  local active = vim.treesitter.highlighter.active[buffer]
  if not active or active.tree:lang() ~= 'markdown' then
    return
  end
  local tree = active.tree
  active:destroy()
  vim.treesitter.highlighter.new(tree, { queries = { markdown = M.block_query() } })
end

--- Highlights `buffer` with Neovim's own queries again.
function M.stop(buffer)
  local active = vim.treesitter.highlighter.active[buffer]
  if not active or active.tree:lang() ~= 'markdown' then
    return
  end
  local tree = active.tree
  active:destroy()
  vim.treesitter.highlighter.new(tree)
end

return M
