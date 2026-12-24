-- The other plugins that draw Markdown buffers in place, render-markdown.nvim (LazyVim's Markdown extra has it) and
-- markview.nvim: whether one draws a buffer, and switching it off and on for that buffer only. A plugin that isn't
-- loaded is never loaded from here. markview's state and actions aren't documented for other plugins; the check fails
-- when they change.

local M = {}

local plugins = {
  {
    module = 'render-markdown',
    draws = function(buffer)
      return require('render-markdown').get(buffer) == true
    end,
    switch = function(buffer, on)
      vim.api.nvim_buf_call(buffer, function()
        require('render-markdown').set_buf(on)
      end)
    end,
  },
  {
    -- Its `markview` module is loaded only by a writer's own setup; its state, once it has attached to a buffer.
    module = 'markview.state',
    draws = function(buffer)
      local state = require('markview.state')
      local own = state.get_buffer_state(buffer, false)
      return state.enabled() and state.buf_attached(buffer) and own ~= nil and own.enable == true
    end,
    switch = function(buffer, on)
      local actions = require('markview.actions')
      if on then
        actions.enable(buffer)
      else
        actions.disable(buffer)
      end
    end,
  },
}

--- The plugins that draw `buffer` now.
function M.drawing(buffer)
  return vim.tbl_filter(function(plugin)
    if not package.loaded[plugin.module] then
      return false
    end
    local ok, draws = pcall(plugin.draws, buffer)
    return ok and draws
  end, plugins)
end

--- Switches `which`, plugins `drawing` gave, on or off for `buffer`.
function M.switch(which, buffer, on)
  for _, plugin in ipairs(which) do
    pcall(plugin.switch, buffer, on)
  end
end

return M
