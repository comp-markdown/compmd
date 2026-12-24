-- The drawing ([a document drawn in the editor], decisions 2 to 6 and 15): the server's plan for the lines a window
-- shows and the window's width (`compmd/drawing`), drawn by extmarks, as render-markdown.nvim draws: over the text that
-- is there. It draws no `prefix`: the status column has one width for the whole window, so a container's gutter is an
-- inline insert, and a long line in a container wraps as Neovim wraps it. A table's cells are padded inline; one wider
-- than a window that wraps comes laid out as a `block`, its lines hidden and its rows drawn in their place. A mark gives way while the cursor is on
-- one of its `reveal` lines, in insert mode too, and the buffer is drawn only in the modes `compmd.render.modes` names
-- (normal, insert, command and terminal by default; visual shows the raw text). Each style is a highlight group linked
-- to the Markdown one, so a colour scheme or the writer restyles it.
--
-- [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

local markdown_highlights = require('compmd.markdown_highlights')
local markdown_plugins = require('compmd.markdown_plugins')

local M = {}

local namespace = vim.api.nvim_create_namespace('compmd.drawing')

--- The primitives this renderer draws: all but `prefix`.
M.primitives = { 'hide', 'replace', 'insert', 'line', 'style', 'block' }

--- How many lines around a window's are asked for, so a scroll of a few lines needs no new plan.
local MARGIN = 100

--- The highlight group of each style, and the group it is linked to by default.
local links = {
  ['compmd.text'] = { 'CompmdText', 'Normal' },
  ['compmd.heading.1'] = { 'CompmdHeading1', '@markup.heading.1.markdown' },
  ['compmd.heading.2'] = { 'CompmdHeading2', '@markup.heading.2.markdown' },
  ['compmd.heading.3'] = { 'CompmdHeading3', '@markup.heading.3.markdown' },
  ['compmd.heading.4'] = { 'CompmdHeading4', '@markup.heading.4.markdown' },
  ['compmd.heading.5'] = { 'CompmdHeading5', '@markup.heading.5.markdown' },
  ['compmd.heading.6'] = { 'CompmdHeading6', '@markup.heading.6.markdown' },
  ['compmd.heading.marker'] = { 'CompmdHeadingMarker', 'Comment' },
  ['compmd.code.language'] = { 'CompmdCodeLanguage', 'Special' },
  ['compmd.code.fence'] = { 'CompmdCodeFence', 'Comment' },
  ['compmd.code.inline'] = { 'CompmdCodeInline', '@markup.raw.markdown_inline' },
  ['compmd.rule'] = { 'CompmdRule', '@punctuation.special' },
  ['compmd.bullet.1'] = { 'CompmdBullet1', '@markup.list' },
  ['compmd.bullet.2'] = { 'CompmdBullet2', '@markup.list' },
  ['compmd.bullet.3'] = { 'CompmdBullet3', '@markup.list' },
  ['compmd.bullet.4'] = { 'CompmdBullet4', '@markup.list' },
  ['compmd.checkbox.checked'] = { 'CompmdCheckboxChecked', '@markup.list.checked' },
  ['compmd.checkbox.unchecked'] = { 'CompmdCheckboxUnchecked', '@markup.list.unchecked' },
  ['compmd.callout.note'] = { 'CompmdCalloutNote', 'DiagnosticInfo' },
  ['compmd.callout.tip'] = { 'CompmdCalloutTip', 'DiagnosticOk' },
  ['compmd.callout.important'] = { 'CompmdCalloutImportant', 'DiagnosticHint' },
  ['compmd.callout.warning'] = { 'CompmdCalloutWarning', 'DiagnosticWarn' },
  ['compmd.callout.caution'] = { 'CompmdCalloutCaution', 'DiagnosticError' },
  ['compmd.table.border'] = { 'CompmdTableBorder', '@punctuation.special' },
  ['compmd.container.border'] = { 'CompmdContainerBorder', '@punctuation.bracket' },
  ['compmd.component'] = { 'CompmdComponent', '@tag' },
  ['compmd.slot'] = { 'CompmdSlot', '@label' },
  ['compmd.param'] = { 'CompmdParam', 'Comment' },
  ['compmd.frontmatter.md'] = { 'CompmdFrontmatterMd', 'Comment' },
  ['compmd.frontmatter'] = { 'CompmdFrontmatter', 'Comment' },
}

--- The highlight group of `style`: its own, or for a quote of any depth `CompmdQuoteN`, linked to `@markup.quote`.
function M.group(style)
  local known = links[style]
  if known then
    return known[1]
  end
  local depth = style:match('^compmd%.quote%.(%d+)$')
  if depth then
    local group = 'CompmdQuote' .. depth
    vim.api.nvim_set_hl(0, group, { link = '@markup.quote', default = true })
    return group
  end
  return 'Normal'
end

--- The groups a heading level takes its colour from when the colour scheme gives its Markdown heading none of its own
--- (Neovim's default scheme draws them all as bold text): groups every scheme colours.
local heading_colours = { 'DiagnosticWarn', 'DiagnosticInfo', 'DiagnosticOk', 'DiagnosticHint', 'Special', 'Comment' }

--- The foreground of the group `name`, its links followed.
local function foreground(name)
  return vim.api.nvim_get_hl(0, { name = name, link = false }).fg
end

--- Defines heading level `level`'s group: linked to the scheme's Markdown heading when that has a colour of its own,
--- else bold in the level's colour from `heading_colours`.
local function define_heading(level)
  local group, markdown = 'CompmdHeading' .. level, ('@markup.heading.%d.markdown'):format(level)
  local own = foreground(markdown)
  if own and own ~= foreground('Normal') then
    vim.api.nvim_set_hl(0, group, { link = markdown, default = true })
  else
    vim.api.nvim_set_hl(0, group, { fg = foreground(heading_colours[level]), bold = true, default = true })
  end
end

--- Links every style's group to its Markdown one, unless the colour scheme or the writer set it; a heading's has a
--- colour whatever the scheme.
function M.define_groups()
  for style, link in pairs(links) do
    if not style:match('^compmd%.heading%.%d$') then
      vim.api.nvim_set_hl(0, link[1], { link = link[2], default = true })
    end
  end
  for level = 1, 6 do
    define_heading(level)
  end
end

--- The drawing of each buffer: its `client`, its last `plan`, whether it is `prepared` to be drawn, whether it is
--- `left` to another plugin that draws Markdown, and the plugins `switched_off` for it.
local buffers = {}

--- The byte column of `position` in `buffer`, which counts in `encoding`.
local function column(buffer, position, encoding)
  local line = vim.api.nvim_buf_get_lines(buffer, position.line, position.line + 1, false)[1] or ''
  if encoding == 'utf-8' then
    return math.min(position.character, #line)
  end
  local ok, byte = pcall(vim.str_byteindex, line, encoding, position.character, false)
  return ok and byte or #line
end

--- Whether the cursor of `window` is on one of `mark`'s reveal lines, so it gives way.
local function revealed(mark, cursor)
  local reveal = mark.reveal
  return reveal ~= nil and reveal.first <= cursor and cursor <= reveal.last
end

--- The modes the buffer is drawn in, by their first letter: the client's `compmd.render.modes`.
function M.modes(client)
  local settings = client.settings and client.settings.compmd or {}
  return (settings.render and settings.render.modes) or { 'n', 'i', 'c', 't' }
end

--- The chunks of a `line` mark: its segments, then its fill repeated to `width` display cells.
local function line_chunks(mark, width)
  local chunks, used = {}, 0
  for _, segment in ipairs(mark.segments or {}) do
    table.insert(chunks, { segment.text, M.group(segment.style) })
    used = used + vim.fn.strdisplaywidth(segment.text)
  end
  local fill = mark.fill
  if fill and fill.text ~= '' then
    local cell = vim.fn.strdisplaywidth(fill.text)
    local count = math.max(0, math.floor((width - used) / math.max(cell, 1)))
    table.insert(chunks, { fill.text:rep(count), M.group(fill.style) })
  end
  return chunks
end

--- Whether `mark` hides whole lines: a range from a line's start to a later line's start.
local function hides_whole_lines(mark)
  local range = mark.range
  return mark.kind == 'hide'
    and range.start.character == 0
    and range['end'].character == 0
    and range['end'].line > range.start.line
end

--- The lines `marks` hide whole that a `line` above them stands in for (a container's opener with its continuation
--- lines, a rule, a frontmatter fence). The first of them is drawn over rather than hidden with a line of its own
--- above it, which Neovim would hide with the line; the others stay hidden.
local function stood_in_for(marks)
  local hidden, lines = {}, {}
  for _, mark in ipairs(marks) do
    if hides_whole_lines(mark) then
      hidden[mark.range.start.line] = true
    end
  end
  for _, mark in ipairs(marks) do
    if mark.kind == 'line' and mark.above and hidden[mark.line] then
      lines[mark.line] = true
    end
  end
  return lines
end

--- Draws `mark` in `buffer`, whose window is `view` (its text's `width`, whether it wraps), the lines `drawn_over`
--- drawn over.
local function draw(buffer, mark, encoding, view, drawn_over)
  local width = view.width
  local set = function(line, col, options)
    pcall(vim.api.nvim_buf_set_extmark, buffer, namespace, line, col, options)
  end
  local kind = mark.kind
  if kind == 'hide' or kind == 'replace' then
    local range = mark.range
    if hides_whole_lines(mark) then
      local first = drawn_over[range.start.line] and range.start.line + 1 or range.start.line
      if first <= range['end'].line - 1 then
        set(first, 0, { end_row = range['end'].line - 1, conceal_lines = '' })
      end
      return
    end
    local start = column(buffer, range.start, encoding)
    set(range.start.line, start, {
      end_row = range['end'].line,
      end_col = column(buffer, range['end'], encoding),
      conceal = '',
    })
    if kind == 'replace' then
      set(range.start.line, start, { virt_text = { { mark.text, M.group(mark.style) } }, virt_text_pos = 'inline' })
    end
  elseif kind == 'insert' then
    local position = mark.position
    set(position.line, column(buffer, position, encoding), {
      virt_text = { { mark.text, M.group(mark.style) } },
      virt_text_pos = 'inline',
    })
  elseif kind == 'line' and mark.above and drawn_over[mark.line] then
    -- Over the line it stands for, to the window's edge and at least over all of that line's text.
    local chunks = line_chunks(mark, width)
    local text = vim.api.nvim_buf_get_lines(buffer, mark.line, mark.line + 1, false)[1] or ''
    local drawn = 0
    for _, chunk in ipairs(chunks) do
      drawn = drawn + vim.fn.strdisplaywidth(chunk[1])
    end
    local rest = math.max(width, vim.fn.strdisplaywidth(text)) - drawn
    if rest > 0 then
      table.insert(chunks, { (' '):rep(rest), 'Normal' })
    end
    set(mark.line, 0, { virt_text = chunks, virt_text_pos = 'overlay' })
  elseif kind == 'line' then
    -- In a window that doesn't wrap, a line of its own scrolls with the text, so a table's borders stay with its rows.
    set(mark.line, 0, {
      virt_lines = { line_chunks(mark, width) },
      virt_lines_above = mark.above,
      virt_lines_overflow = view.wrap and 'trunc' or 'scroll',
    })
  elseif kind == 'style' then
    local range = mark.range
    set(range.start.line, column(buffer, range.start, encoding), {
      end_row = range['end'].line,
      end_col = column(buffer, range['end'], encoding),
      hl_group = M.group(mark.style),
      hl_eol = mark.wholeLine,
      -- Over tree-sitter's highlights (100) and semantic tokens' (125): a heading's colour and the frontmatter set
      -- back are the drawing's.
      priority = 200,
    })
  end
end

--- The chunks of a block's row: its segments.
local function row_chunks(row)
  local chunks = {}
  for _, segment in ipairs(row) do
    table.insert(chunks, { segment.text, M.group(segment.style) })
  end
  return chunks
end

--- Draws the blocks among `marks` in `buffer`: each one's lines hidden, and its rows as virtual lines above the next
--- line that is shown, or below the last one shown before it at the buffer's end. Neovim hides a hidden line's virtual
--- lines with it, so the rows of blocks one after another go on the same line, in order.
local function draw_blocks(buffer, marks, hidden)
  local count = vim.api.nvim_buf_line_count(buffer)
  local rows_at = {}
  for _, mark in ipairs(marks) do
    if mark.kind == 'block' then
      local lines = mark.lines
      pcall(vim.api.nvim_buf_set_extmark, buffer, namespace, lines.first, 0, {
        end_row = lines.last,
        conceal_lines = '',
      })
      local line, above = lines.last + 1, true
      while line < count and hidden[line] do
        line = line + 1
      end
      if line >= count then
        line, above = lines.first - 1, false
        while line >= 0 and hidden[line] do
          line = line - 1
        end
      end
      if line >= 0 then
        local key = line .. (above and 'a' or 'b')
        rows_at[key] = rows_at[key] or { line = line, above = above, rows = {} }
        for _, row in ipairs(mark.rows) do
          table.insert(rows_at[key].rows, row_chunks(row))
        end
      end
    end
  end
  for _, at in pairs(rows_at) do
    pcall(vim.api.nvim_buf_set_extmark, buffer, namespace, at.line, 0, {
      virt_lines = at.rows,
      virt_lines_above = at.above,
    })
  end
end

--- The lines `marks` hide whole: a block's, and a `hide` of whole lines but the one a `line` stands in for.
local function hidden_lines(marks, drawn_over)
  local hidden = {}
  for _, mark in ipairs(marks) do
    if mark.kind == 'block' then
      for line = mark.lines.first, mark.lines.last do
        hidden[line] = true
      end
    elseif hides_whole_lines(mark) then
      local first = mark.range.start.line
      for line = drawn_over[first] and first + 1 or first, mark.range['end'].line - 1 do
        hidden[line] = true
      end
    end
  end
  return hidden
end

--- What the server lays out for: `window`'s text width (its own less the number, sign and fold columns) and whether
--- it wraps.
local function view_of(window)
  if window == -1 then
    return { width = 80, wrap = true }
  end
  local info = vim.fn.getwininfo(window)[1]
  return {
    width = vim.api.nvim_win_get_width(window) - (info and info.textoff or 0),
    wrap = vim.wo[window].wrap,
  }
end

--- Conceals what the drawing's marks hide in `window`, on the cursor's line too.
local function conceal_in(window)
  if window ~= -1 then
    vim.wo[window][0].conceallevel = 2
    vim.wo[window][0].concealcursor = 'nvic'
  end
end

--- Sets `buffer`'s window and highlighting up for the drawing.
local function prepare(buffer)
  buffers[buffer].prepared = true
  conceal_in(vim.fn.bufwinid(buffer))
  markdown_highlights.start(buffer)
end

--- Leaves `buffer`, a plain Markdown file, to the plugins that draw it, those switched off for it on again.
local function leave(buffer, state)
  if state.prepared then
    state.prepared = false
    markdown_highlights.stop(buffer)
  end
  markdown_plugins.switch(state.switched_off or {}, buffer, true)
  state.left, state.switched_off = true, nil
end

--- Takes `buffer` over from `others`, the plugins that draw it. They set its window and highlighting back as they are
--- switched off, some once Neovim is idle, so the drawing's are set after that.
local function take_over(buffer, state, others)
  markdown_plugins.switch(others, buffer, false)
  state.switched_off = vim.list_extend(state.switched_off or {}, others)
  state.prepared = true
  vim.schedule(function()
    if buffers[buffer] == state and state.prepared and vim.api.nvim_buf_is_valid(buffer) then
      prepare(buffer)
    end
  end)
end

--- Settles who draws `buffer`, for one plugin only to draw it: a plain Markdown file is left to another plugin that
--- draws Markdown, for as long as it is one, so that plugin's own switch shows the raw text; any other is taken over.
--- With a server that doesn't say what a `.md` file is (1.5.0 or earlier), every one is left.
local function settle(buffer, state)
  local others = markdown_plugins.drawing(buffer)
  if vim.bo[buffer].filetype == 'markdown' and state.plan.plainMarkdown ~= false then
    if not state.left and (state.switched_off or #others > 0) then
      leave(buffer, state)
    end
  else
    state.left = false
    if #others > 0 then
      take_over(buffer, state, others)
    end
  end
  if not state.left and not state.prepared then
    prepare(buffer)
  end
end

--- Draws `buffer`'s last plan again, as the cursor and the mode are now: nothing in a buffer left to another plugin or
--- outside the drawing's modes, and a mark on the cursor's reveal lines left out.
function M.redraw(buffer)
  local state = buffers[buffer]
  if not state or not vim.api.nvim_buf_is_valid(buffer) then
    return
  end
  vim.api.nvim_buf_clear_namespace(buffer, namespace, 0, -1)
  local window = vim.fn.bufwinid(buffer)
  -- A buffer in no window is settled once it is shown: another plugin can't clear its drawing before that.
  if not state.plan or window == -1 then
    return
  end
  settle(buffer, state)
  local mode = vim.api.nvim_get_mode().mode:sub(1, 1)
  if state.left or not vim.list_contains(M.modes(state.client), mode) then
    return
  end
  local cursor = vim.api.nvim_win_get_cursor(window)[1] - 1
  local view = view_of(window)
  local shown = vim.tbl_filter(function(mark)
    return not revealed(mark, cursor)
  end, state.plan.marks)
  local drawn_over = stood_in_for(shown)
  for _, mark in ipairs(shown) do
    draw(buffer, mark, state.client.offset_encoding, view, drawn_over)
  end
  draw_blocks(buffer, shown, hidden_lines(shown, drawn_over))
end

--- Whether `buffer` shows inlay hints: the server counts the values they show in a table's cells.
local function shows_hints(buffer)
  return vim.lsp.inlay_hint.is_enabled({ bufnr = buffer })
end

--- Asks for the plan of the lines `buffer`'s window shows, and draws it unless the buffer changed since.
function M.request(buffer)
  local state = buffers[buffer]
  if not state or not vim.api.nvim_buf_is_valid(buffer) then
    return
  end
  local window = vim.fn.bufwinid(buffer)
  local first, last = 0, vim.api.nvim_buf_line_count(buffer)
  if window ~= -1 then
    first = math.max(0, vim.fn.line('w0', window) - 1 - MARGIN)
    last = vim.fn.line('w$', window) + MARGIN
  end
  local params = {
    textDocument = { uri = vim.uri_from_bufnr(buffer), version = vim.lsp.util.buf_versions[buffer] },
    range = { start = { line = first, character = 0 }, ['end'] = { line = last, character = 0 } },
    window = view_of(window),
    inlayHints = shows_hints(buffer),
  }
  state.inlay_hints = params.inlayHints
  state.width = params.window.width
  state.client:request('compmd/drawing', params, function(err, plan)
    if err or not plan or plan == vim.NIL or not buffers[buffer] then
      return
    end
    if plan.version < (vim.lsp.util.buf_versions[buffer] or 0) then
      return
    end
    buffers[buffer].plan = plan
    M.redraw(buffer)
  end, buffer)
end

-- Neovim has no event for a sign, number or fold column that comes or goes (the last diagnostic's sign), which makes a
-- window's text wider or narrower: the width is looked at after each redraw, the first moment the new one is known.
vim.api.nvim_set_decoration_provider(vim.api.nvim_create_namespace('compmd.drawing.width'), {
  on_end = function()
    for buffer, state in pairs(buffers) do
      local window = vim.api.nvim_buf_is_valid(buffer) and vim.fn.bufwinid(buffer) or -1
      if window ~= -1 and state.width ~= view_of(window).width then
        vim.schedule(function()
          M.request(buffer)
        end)
      end
    end
  end,
})

--- Draws `buffer` with `client`'s plans from now on: asked for when it opens, after each change the client sends, on
--- a scroll, when its window is resized, its text gets wider or narrower or its wrapping changes, and when the server
--- asks (`compmd/drawing/refresh`); drawn again when the cursor or the mode moves.
function M.attach(client, buffer)
  if buffers[buffer] then
    return
  end
  buffers[buffer] = { client = client }
  local group = vim.api.nvim_create_augroup('compmd.drawing.' .. buffer, { clear = true })
  local on = function(events, callback, options)
    vim.api.nvim_create_autocmd(events, vim.tbl_extend('force', { group = group, buffer = buffer, callback = callback }, options or {}))
  end
  on('LspNotify', function(event)
    if event.data.method == 'textDocument/didChange' and event.data.client_id == client.id then
      M.request(buffer)
    end
  end)
  on('WinScrolled', function()
    M.request(buffer)
  end)
  -- A window resized, or its wrapping changed, is laid out again.
  vim.api.nvim_create_autocmd('WinResized', {
    group = group,
    callback = function()
      for _, window in ipairs(vim.v.event.windows or {}) do
        if vim.api.nvim_win_is_valid(window) and vim.api.nvim_win_get_buf(window) == buffer then
          return M.request(buffer)
        end
      end
    end,
  })
  vim.api.nvim_create_autocmd('OptionSet', {
    group = group,
    pattern = 'wrap',
    callback = function()
      if vim.api.nvim_get_current_buf() == buffer then
        M.request(buffer)
      end
    end,
  })
  -- Neovim has no event for inlay hints switched on or off: they are looked at each time it waits for a key, so right
  -- after the command that switched them, in whichever buffer it ran.
  vim.api.nvim_create_autocmd('SafeState', {
    group = group,
    callback = function()
      local state = buffers[buffer]
      if state and state.inlay_hints ~= shows_hints(buffer) then
        M.request(buffer)
      end
    end,
  })
  on({ 'CursorMoved', 'CursorMovedI', 'ModeChanged' }, function()
    M.redraw(buffer)
  end)
  on('BufWinEnter', function()
    if buffers[buffer].prepared then
      conceal_in(vim.fn.bufwinid(buffer))
    end
    M.redraw(buffer)
  end)
  on('LspDetach', function(event)
    if event.data.client_id == client.id then
      M.detach(buffer)
    end
  end)
  M.request(buffer)
end

--- Stops drawing `buffer`, and clears what was drawn; the plugins switched off for it draw it again.
function M.detach(buffer)
  local state = buffers[buffer]
  buffers[buffer] = nil
  pcall(vim.api.nvim_del_augroup_by_name, 'compmd.drawing.' .. buffer)
  if state and vim.api.nvim_buf_is_valid(buffer) then
    vim.api.nvim_buf_clear_namespace(buffer, namespace, 0, -1)
    if state.prepared then
      markdown_highlights.stop(buffer)
    end
    markdown_plugins.switch(state.switched_off or {}, buffer, true)
  end
end

--- The server asks for every plan again: each buffer `client` draws asks.
function M.refresh(client)
  for buffer, state in pairs(buffers) do
    if state.client.id == client.id then
      M.request(buffer)
    end
  end
end

--- The namespace the marks are drawn in, for a check to read.
M.namespace = namespace

return M
