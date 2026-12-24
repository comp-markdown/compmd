-- The plugin checked in a headless Neovim, as a writer installs it, against local builds: the file type, the three
-- parsers installed through nvim-treesitter with their queries, and the language server through `lsp/compmd.lua`.
-- `cargo make neovim-check` builds what it needs and runs it:
--
--   nvim --headless -l editors/neovim/test/check.lua <nvim-treesitter> <compmd-grammars> <install folder> <compmd-lsp> \
--     <folder of render-markdown.nvim and markview.nvim>
--
-- With `''` for <compmd-grammars>, the grammars come from comp-markdown/compmd-grammars, as a writer's do: the
-- published plugin's CI runs it so. It exits 0 when everything holds, else 1, saying what didn't.

local treesitter, grammars, site, server, markdown_plugins = arg[1], arg[2], arg[3], arg[4], arg[5]
local here = vim.fs.dirname(vim.fs.dirname(vim.fs.abspath(arg[0])))
local failures = {}

local function check(holds, what)
  print((holds and 'ok   ' or 'FAIL ') .. what)
  if not holds then
    table.insert(failures, what)
  end
end

-- A browser that opens nothing, so the preview's command can run here.
dofile(here .. '/test/setup.lua')(treesitter, grammars, site, server, { preview = { browser = 'true' } })
check(
  vim.iter({ 'compmd', 'compmd_inline', 'cel' }):all(function(grammar)
    return vim.list_contains(require('nvim-treesitter').get_installed(), grammar)
  end),
  ':TSInstall compmd installs the three parsers with their queries'
)

-- A document with a component its project doesn't have (F002), an interpolation and an expression.
local folder = vim.fn.tempname()
vim.fn.mkdir(folder, 'p')
local document = folder .. '/notes.comp.md'
vim.fn.writefile({
  '---',
  'title: Harbour notes',
  '---',
  '',
  '# {{md.doc.title}}',
  '',
  '::: nowhere {wide=(1 + 2)}',
  'The tide is in.',
  '::: /nowhere',
}, document)
vim.cmd.edit(document)
local buffer = vim.api.nvim_get_current_buf()
check(vim.bo[buffer].filetype == 'compmd', 'a .comp.md file is compmd')
check(vim.treesitter.highlighter.active[buffer] ~= nil, 'a compmd buffer is highlighted by its parser')

-- Headless, nothing is drawn, so nothing parses the buffer: it is parsed whole, its injections too.
vim.treesitter.get_parser(buffer, 'compmd'):parse(true)
local function captures(row, col)
  return vim.iter(vim.treesitter.get_captures_at_pos(buffer, row, col))
    :map(function(capture)
      return capture.capture
    end)
    :totable()
end
check(vim.list_contains(captures(6, 4), 'tag'), "a container's name is @tag")
check(vim.list_contains(captures(4, 5), 'variable'), "an interpolation's path is @variable (compmd_inline, injected)")
check(vim.list_contains(captures(6, 19), 'number'), "an expression's number is @number (cel, injected)")
check(vim.treesitter.foldexpr(7) ~= '0', 'a container folds')

local attached = vim.wait(20000, function()
  return #vim.lsp.get_clients({ bufnr = buffer, name = 'compmd' }) > 0
end, 50)
check(attached, 'compmd-lsp attaches through lsp/compmd.lua, enabled by the plugin')
local diagnosed = vim.wait(20000, function()
  return vim.iter(vim.diagnostic.get(buffer)):any(function(diagnostic)
    return diagnostic.code == 'F002'
  end)
end, 50)
check(diagnosed, 'the unknown component is F002')

local client = vim.lsp.get_clients({ bufnr = buffer, name = 'compmd' })[1]
if client then
  local position = { line = 0, character = 0 }
  local actions = client:request_sync('textDocument/codeAction', {
    textDocument = { uri = vim.uri_from_bufnr(buffer) },
    range = { start = position, ['end'] = position },
    context = { diagnostics = {} },
  }, 20000, buffer)
  local titles = vim.iter((actions and actions.result) or {})
    :map(function(action)
      return action.title
    end)
    :totable()
  check(vim.list_contains(titles, 'Open preview'), 'Open preview is a code action')
  check(vim.api.nvim_buf_get_commands(buffer, {}).LspCompmdPreview ~= nil, ':LspCompmdPreview is the buffer\'s')
  local preview = client:request_sync('workspace/executeCommand', {
    command = 'compmd.preview',
    arguments = { vim.uri_from_bufnr(buffer) },
  }, 20000, buffer)
  local url = preview and preview.result
  check(type(url) == 'string' and url:match('^http://127%.0%.0%.1:%d+/%x+/%d+/files/.*notes%.comp%.md$') ~= nil, 'compmd.preview serves the page')
end

-- The drawing: the server's plan, drawn by extmarks, giving way on the cursor's line.
local drawing = require('compmd.drawing')
local function marks(of)
  return vim.iter(vim.api.nvim_buf_get_extmarks(of, drawing.namespace, 0, -1, { details = true }))
    :map(function(mark)
      return { row = mark[2], col = mark[3], details = mark[4] }
    end)
    :totable()
end
local function texts(mark)
  local chunks = mark.details.virt_text or (mark.details.virt_lines or {})[1] or {}
  return table.concat(vim.iter(chunks):map(function(chunk)
    return chunk[1]
  end):totable())
end
local function on_row(of, row, holds)
  return vim.iter(marks(of)):any(function(mark)
    return mark.row == row and holds(mark)
  end)
end
vim.api.nvim_win_set_cursor(0, { 8, 0 })
local drawn = vim.wait(20000, function()
  return #marks(buffer) > 0
end, 50)
check(drawn, 'the buffer is drawn by the server\'s plan')
check(on_row(buffer, 4, function(mark)
  return texts(mark) == 'H1' and mark.details.virt_text[1][2] == 'CompmdHeadingMarker'
end), "a heading's # is replaced by its level, H1, set back")
local function gutter_on(of, row)
  return on_row(of, row, function(mark)
    return mark.details.virt_text_pos == 'inline' and texts(mark) == '│ '
  end)
end
check(
  gutter_on(buffer, 7) and not gutter_on(buffer, 6),
  "a container's lines have its gutter before them, its opener none"
)
check(vim.wo.statuscolumn == '', 'and the status column is the window\'s own, so no other line moves')
check(on_row(buffer, 6, function(mark)
  return mark.details.hl_group == 'CompmdComponent'
end) and not on_row(buffer, 6, function(mark)
  return mark.details.conceal_lines ~= nil or mark.details.virt_text ~= nil
end), 'its opener is as written, its name in the component style')
check(vim.fn.hlexists('CompmdHeading1') == 1, 'each style has its highlight group')
for level = 1, 6 do
  check(
    vim.api.nvim_get_hl(0, { name = 'CompmdHeading' .. level, link = false }).fg ~= nil,
    'heading ' .. level .. ' has a colour, in the default colour scheme too'
  )
end
vim.api.nvim_win_set_cursor(0, { 5, 0 })
drawing.redraw(buffer)
check(not on_row(buffer, 4, function(mark)
  return texts(mark) == 'H1'
end), "the heading's line gives way while the cursor is on it")

local markdown = folder .. '/notes.md'
vim.fn.writefile({ '# Notes', '', '::: box', 'Text.', '::: /box' }, markdown)
vim.cmd.edit(markdown)
local plain = vim.api.nvim_get_current_buf()
check(vim.bo[plain].filetype == 'markdown', 'a .md file is markdown')
vim.api.nvim_win_set_cursor(0, { 4, 0 })
local plain_drawn = vim.wait(20000, function()
  return #marks(plain) > 0
end, 50)
check(plain_drawn and on_row(plain, 0, function(mark)
  return texts(mark) == 'H1'
end), 'a Markdown buffer is drawn too')
check(not on_row(plain, 2, function(mark)
  return mark.details.conceal_lines ~= nil
end), 'and its ::: is text, not a box')

-- What Neovim's own highlighting hides in `of` at the drawing's `conceallevel` 2, from the queries its highlighter
-- runs: by row, the spans hidden on one line, each with the text shown in its place, and the rows hidden whole.
local function highlighting_concealed(of)
  local spans, rows = {}, {}
  local highlighter = vim.treesitter.highlighter.active[of]
  if not highlighter then
    return spans, rows
  end
  highlighter.tree:parse(true)
  highlighter.tree:for_each_tree(function(tree, language_tree)
    local query = highlighter:get_query(language_tree:lang()):query()
    if not query then
      return
    end
    for id, node, metadata in query:iter_captures(tree:root(), of) do
      local own = metadata[id] or {}
      local range = vim.treesitter.get_range(node, of, own)
      local first, first_col, last, last_col = range[1], range[2], range[4], range[5]
      if own.conceal_lines or metadata.conceal_lines then
        for row = first, math.max(first, last_col == 0 and last - 1 or last) do
          rows[row] = true
        end
      end
      local shown = own.conceal or metadata.conceal
      if shown and first == last then
        spans[first] = spans[first] or {}
        table.insert(spans[first], { first_col, last_col, shown })
      end
    end
  end)
  return spans, rows
end

-- The lines of `of` as drawn, rebuilt from its text, the extmarks and what Neovim's highlighting hides: concealed text
-- left out, inline text put in, hidden lines dropped, and lines drawn above or below a line added. A headless Neovim
-- has no screen to read.
local function drawn_lines(of)
  local all = marks(of)
  local highlighting_spans, highlighting_rows = highlighting_concealed(of)
  local out = {}
  for row, text in ipairs(vim.api.nvim_buf_get_lines(of, 0, -1, false)) do
    local hidden, inserted, concealed, above, below, overlay = highlighting_rows[row - 1] == true, {}, {}, {}, {}, nil
    for _, span in ipairs(highlighting_spans[row - 1] or {}) do
      table.insert(concealed, { span[1], span[2] })
      if span[3] ~= '' then
        table.insert(inserted, { span[1], span[3] })
      end
    end
    for _, mark in ipairs(all) do
      local details = mark.details
      if details.conceal_lines and mark.row <= row - 1 and row - 1 <= (details.end_row or mark.row) then
        hidden = true
      end
      if mark.row == row - 1 then
        if details.virt_text_pos == 'overlay' then
          overlay = vim.trim(texts(mark))
        end
        if details.conceal == '' then
          table.insert(concealed, { mark.col, details.end_col })
        end
        if details.virt_text_pos == 'inline' then
          table.insert(inserted, { mark.col, texts(mark) })
        end
        for _, chunks in ipairs(details.virt_lines or {}) do
          local text = table.concat(vim.iter(chunks):map(function(chunk)
            return chunk[1]
          end):totable())
          table.insert(details.virt_lines_above and above or below, text)
        end
      end
    end
    vim.list_extend(out, above)
    if overlay then
      table.insert(out, overlay)
    elseif not hidden then
      local line = {}
      for col = 0, #text do
        for _, insert in ipairs(inserted) do
          if insert[1] == col then
            table.insert(line, insert[2])
          end
        end
        local inside = vim.iter(concealed):any(function(span)
          return span[1] <= col and col < span[2]
        end)
        if col < #text and not inside then
          table.insert(line, text:sub(col + 1, col + 1))
        end
      end
      table.insert(out, table.concat(line))
    end
    vim.list_extend(out, below)
  end
  return out
end

-- Tables: an aligned one is drawn with its separators in line; typing `|` aligns an unaligned one, which is then
-- drawn so too (on-type formatting, which the plugin turns on).
local tables = folder .. '/tables.md'
vim.fn.writefile({
  'Tides.',
  '',
  '| Tide | Time  |',
  '| ---- | ----: |',
  '| High | 06:12 |',
  '',
  '| Tide | Time |',
  '| --- | ---: |',
  '| Low | 12:30 |',
}, tables)
vim.cmd.edit(tables)
local table_buffer = vim.api.nvim_get_current_buf()
vim.api.nvim_win_set_cursor(0, { 1, 0 })
local function box(first, last)
  local lines = drawn_lines(table_buffer)
  local widths = {}
  for index = first, last do
    widths[vim.fn.strdisplaywidth(lines[index] or '')] = true
  end
  return vim.tbl_count(widths) == 1 and lines[first]:find('┌', 1, true) ~= nil
end
check(vim.wait(20000, function()
  return box(3, 7)
end, 50), "an aligned table's box lines up: " .. table.concat(drawn_lines(table_buffer), ' / '))
-- An unaligned one is padded in the drawing, as render-markdown.nvim pads it, in a window that wraps or not.
check(box(9, 13), "an unaligned table's box lines up, its cells padded: " .. table.concat(drawn_lines(table_buffer), ' / '))
vim.wo.wrap = false
drawing.request(table_buffer)
check(vim.wait(20000, function()
  return box(9, 13)
end, 50), 'and in a window that doesn\'t wrap: ' .. table.concat(drawn_lines(table_buffer), ' / '))
vim.wo.wrap = true
-- The last row's closing `|` deleted and typed again.
vim.api.nvim_win_set_cursor(0, { 9, 0 })
vim.api.nvim_feedkeys(vim.keycode('$xa|<Esc>'), 'xt', false)
local aligned = vim.wait(20000, function()
  local text = vim.api.nvim_buf_get_lines(table_buffer, 6, 9, false)
  return vim.fn.strdisplaywidth(text[1]) == vim.fn.strdisplaywidth(text[2])
    and vim.fn.strdisplaywidth(text[1]) == vim.fn.strdisplaywidth(text[3])
end, 50)
check(aligned, 'typing | aligns the table: ' .. table.concat(vim.api.nvim_buf_get_lines(table_buffer, 6, 9, false), ' / '))

-- A table whose cells hold inline markup, which Neovim's Markdown highlighting hides: its box lines up as shown, so
-- the markup the server leaves out of the widths (`concealsMarkdown`) is what Neovim hides.
local marked = folder .. '/marked.md'
vim.fn.writefile({
  'Tides.',
  '',
  '| Tide | Note |',
  '| --- | --- |',
  '| **High** | `06:12` |',
  '| Low | [chart](https://example.com/tides) |',
}, marked)
vim.cmd.edit(marked)
local marked_buffer = vim.api.nvim_get_current_buf()
vim.api.nvim_win_set_cursor(0, { 1, 0 })
local function marked_box()
  local lines = drawn_lines(marked_buffer)
  local widths = {}
  for index = 3, 8 do
    widths[vim.fn.strdisplaywidth(lines[index] or '')] = true
  end
  return vim.tbl_count(widths) == 1 and (lines[3] or ''):find('┌', 1, true) ~= nil
end
check(vim.wait(20000, marked_box, 50), "a table with bold, a code span and a link in its cells lines up as shown: "
  .. table.concat(drawn_lines(marked_buffer), ' / '))

-- A table whose cells hold a value, shown beside it as an inlay hint: its box lines up with the hints shown, once they
-- are switched on, and without them, once they are switched off.
local valued = folder .. '/valued.comp.md'
vim.fn.writefile({
  '---',
  'tide: 6.5',
  '---',
  '',
  '| Tide | Height |',
  '| --- | ---: |',
  '| High | {{md.doc.tide}} m |',
  '| {{md.doc.tide}} | 1 m |',
}, valued)
vim.cmd.edit(valued)
local valued_buffer = vim.api.nvim_get_current_buf()
vim.api.nvim_win_set_cursor(0, { 4, 0 })
-- Whether the table's box lines up with each line's hints counted, `count` hints in all.
local function valued_box(count)
  local hints = vim.lsp.inlay_hint.is_enabled({ bufnr = valued_buffer }) and vim.lsp.inlay_hint.get({ bufnr = valued_buffer }) or {}
  local lines = drawn_lines(valued_buffer)
  local top = vim.iter(ipairs(lines)):find(function(_, line)
    return line:find('┌', 1, true) == 1
  end)
  if #hints ~= count or not top then
    return false
  end
  local widths = {}
  for offset = 0, 5 do
    local width = vim.fn.strdisplaywidth(lines[top + offset] or '')
    for _, hint in ipairs(hints) do
      -- The table's rows from the sixth line on, two borders and the header above them.
      if hint.inlay_hint.position.line - 6 + 2 == offset - 1 then
        width = width + 1 + vim.fn.strdisplaywidth(hint.inlay_hint.label)
      end
    end
    widths[width] = true
  end
  return vim.tbl_count(widths) == 1
end
local function valued_lines()
  return table.concat(drawn_lines(valued_buffer), ' / ')
end
check(vim.wait(20000, function()
  return valued_box(0)
end, 50), 'a table with values in its cells lines up with no hints shown: ' .. valued_lines())
vim.lsp.inlay_hint.enable(true, { bufnr = valued_buffer })
drawing.request(valued_buffer)
check(vim.wait(20000, function()
  return valued_box(2)
end, 50), 'and with them, once they are shown: ' .. valued_lines())
vim.lsp.inlay_hint.enable(false, { bufnr = valued_buffer })

-- Hints switched by a command, in a Neovim of its own: this one runs a script, so it never waits for a key, which is
-- when the drawing looks whether they were switched. The cursor doesn't move.
local writer = vim.fn.jobstart({ vim.v.progpath, '--embed', '--headless', '--clean', '-n' }, { rpc = true })
local function in_writer(code, ...)
  return vim.rpcrequest(writer, 'nvim_exec_lua', code, { ... })
end
in_writer([[
  local runtimepath, server, file = ...
  vim.o.runtimepath = runtimepath
  vim.cmd('filetype plugin on')
  vim.cmd.runtime('plugin/compmd.lua')
  vim.lsp.config('compmd', { cmd = { server, '--stdio' } })
  vim.cmd.edit(file)
  vim.api.nvim_win_set_cursor(0, { 4, 0 })
]], vim.o.runtimepath, server, valued)
local function writer_drawing()
  return in_writer([[
    local marks = vim.api.nvim_buf_get_extmarks(0, require('compmd.drawing').namespace, 0, -1, { details = true })
    return vim.inspect(vim.iter(marks):map(function(mark)
      return { mark[2], mark[3], mark[4].virt_text, mark[4].virt_lines }
    end):totable())
  ]])
end
local function writer_draws(holds)
  return vim.wait(20000, function()
    return holds(writer_drawing())
  end, 50)
end
writer_draws(function(drawn_now)
  return drawn_now:find('┌', 1, true) ~= nil
end)
local without_hints = writer_drawing()
vim.rpcrequest(writer, 'nvim_input', ':lua vim.lsp.inlay_hint.enable(true)<CR>')
check(writer_draws(function(drawn_now)
  return drawn_now:find('┌', 1, true) ~= nil and drawn_now ~= without_hints
end), 'a table is laid out for the hints as soon as a command switches them on')
vim.rpcrequest(writer, 'nvim_input', ':lua vim.lsp.inlay_hint.enable(false)<CR>')
check(writer_draws(function(drawn_now)
  return drawn_now == without_hints
end), 'and without them as soon as one switches them off, before the cursor moves')

-- The sign column that comes with a sign and goes with it, in the same Neovim: the frontmatter's rules reach the
-- window's edge both times. A headless Neovim redraws when told to.
local function ruled_to_edge(textoff)
  return in_writer([[
    vim.cmd.redraw()
    local textoff = vim.fn.getwininfo(vim.api.nvim_get_current_win())[1].textoff
    local rule = vim.api.nvim_buf_get_extmarks(0, require('compmd.drawing').namespace, { 0, 0 }, { 0, -1 }, { details = true })
    local width = 0
    for _, mark in ipairs(rule) do
      for _, chunk in ipairs(mark[4].virt_text_pos == 'overlay' and mark[4].virt_text or {}) do
        width = width + vim.fn.strdisplaywidth(chunk[1])
      end
    end
    return textoff == ... and width == vim.api.nvim_win_get_width(0) - textoff
  ]], textoff)
end
local function rules_reach_edge(textoff)
  return vim.wait(20000, function()
    return ruled_to_edge(textoff)
  end, 50)
end
in_writer([[
  vim.wo.signcolumn = 'auto'
  vim.diagnostic.enable(false)
  vim.api.nvim_buf_set_extmark(0, vim.api.nvim_create_namespace('sign'), 4, 0, { sign_text = 'W' })
]])
check(rules_reach_edge(2), "the frontmatter's rules reach the window's edge beside a sign column")
in_writer("vim.api.nvim_buf_clear_namespace(0, vim.api.nvim_create_namespace('sign'), 0, -1)")
check(rules_reach_edge(0), 'and once the last sign, and its column, goes')
vim.fn.jobstop(writer)

-- Beside another plugin that draws Markdown, each in a Neovim of its own: only one of the two draws a buffer. A plain
-- `.md` file is the other's; one with an `md` key is CompMD's, and changes hands as the key comes and goes.
local plain_table = { '# Beds', '', 'Text.', '', '| Bed | Crop |', '| --- | --- |', '| 1 | beans |', '', 'End.' }
local keyed_table = vim.list_extend({ '---', 'md:', '  version: 1', '---', '' }, plain_table)
for plugin, its_namespaces in pairs({ ['render-markdown.nvim'] = '^render%-markdown', ['markview.nvim'] = '^markview' }) do
  local editor = vim.fn.jobstart({ vim.v.progpath, '--embed', '--headless', '--clean', '-n' }, { rpc = true })
  local function in_editor(code, ...)
    return vim.rpcrequest(editor, 'nvim_exec_lua', code, { ... })
  end
  in_editor([[
    local runtimepath, server, plugin = ...
    vim.o.runtimepath = plugin .. ',' .. runtimepath
    vim.cmd('filetype plugin on')
    for _, file in ipairs(vim.fn.glob(plugin .. '/plugin/*.lua', false, true)) do
      vim.cmd.source(file)
    end
    vim.cmd.runtime('plugin/compmd.lua')
    vim.lsp.config('compmd', { cmd = { server, '--stdio' } })
    vim.api.nvim_create_autocmd('FileType', { pattern = 'markdown', callback = function() vim.treesitter.start() end })
    vim.api.nvim_create_autocmd('LspRequest', {
      callback = function(event)
        if event.data.request.method == 'compmd/drawing' and event.data.request.type == 'complete' then
          vim.g.plans = (vim.g.plans or 0) + 1
        end
      end,
    })
  ]], vim.o.runtimepath, vim.fn.exepath(server), vim.fs.abspath(markdown_plugins .. '/' .. plugin))
  -- How many marks CompMD's drawing and the other plugin's have in the buffer, and the window's `conceallevel`.
  local function drawn_by()
    return in_editor([[
      local compmd, other = 0, 0
      for name, id in pairs(vim.api.nvim_get_namespaces()) do
        local count = #vim.api.nvim_buf_get_extmarks(0, id, 0, -1, {})
        if name == 'compmd.drawing' then
          compmd = compmd + count
        elseif name:find(...) then
          other = other + count
        end
      end
      return { compmd = compmd, other = other, conceallevel = vim.wo.conceallevel, plans = vim.g.plans or 0 }
    ]], its_namespaces)
  end
  -- Whether, once the plan `after` more than now has come, `holds` is so and stays so.
  local function settles(plans, holds)
    local function now()
      local drawn_now = drawn_by()
      return drawn_now.plans > plans and holds(drawn_now)
    end
    return vim.wait(20000, now, 50) and not vim.wait(500, function()
      return not now()
    end, 50)
  end
  local function the_others(drawn_now)
    return drawn_now.compmd == 0 and drawn_now.other > 0
  end
  local function compmds(drawn_now)
    return drawn_now.compmd > 0 and drawn_now.other == 0 and drawn_now.conceallevel == 2
  end
  local function open(name, lines)
    local file = folder .. '/' .. plugin .. '-' .. name
    vim.fn.writefile(lines, file)
    local plans = drawn_by().plans
    in_editor('vim.cmd.edit(...) vim.api.nvim_win_set_cursor(0, { 3, 0 })', file)
    return plans
  end
  local function write(lines)
    local plans = drawn_by().plans
    in_editor('vim.api.nvim_buf_set_lines(0, 0, -1, false, ...) vim.cmd.doautocmd("TextChanged")', lines)
    return plans
  end
  local function drawn_text()
    return ' ' .. vim.inspect(drawn_by(), { newline = ' ', indent = '' })
  end
  check(settles(open('plain.md', plain_table), the_others), plugin .. ' alone draws a plain .md file:' .. drawn_text())
  check(settles(write(keyed_table), compmds), 'CompMD alone draws it with an md key:' .. drawn_text())
  check(settles(write(plain_table), the_others), 'and ' .. plugin .. ' again without:' .. drawn_text())
  check(settles(open('keyed.md', keyed_table), compmds), 'CompMD alone draws a .md file with an md key:' .. drawn_text())
  check(settles(open('own.comp.md', plain_table), compmds), 'and a .comp.md file:' .. drawn_text())
  vim.fn.jobstop(editor)
end

-- The frontmatter: its fences drawn as rules and its lines set back, both giving way while the cursor is in it.
local front = folder .. '/front.md'
vim.fn.writefile({ '---', 'title: Harbour notes', '---', '', 'Text.' }, front)
vim.cmd.edit(front)
local front_buffer = vim.api.nvim_get_current_buf()
vim.api.nvim_win_set_cursor(0, { 5, 0 })
local ruled = vim.wait(20000, function()
  local lines = drawn_lines(front_buffer)
  return lines[1] ~= nil and lines[1]:find('─', 1, true) == 1 and lines[2] == 'title: Harbour notes'
end, 50)
check(ruled, 'the frontmatter\'s fences are rules: ' .. table.concat(drawn_lines(front_buffer), ' / '))
check(on_row(front_buffer, 1, function(mark)
  return mark.details.hl_group == 'CompmdFrontmatter' and mark.details.priority > 125
end), 'and its lines are set back, over tree-sitter and semantic tokens')
vim.api.nvim_win_set_cursor(0, { 1, 0 })
drawing.redraw(front_buffer)
check(
  drawn_lines(front_buffer)[1] == '---' and drawn_lines(front_buffer)[3]:find('─', 1, true) == 1,
  'on the first line, as a file opens, the other fence is still a rule'
)
vim.api.nvim_win_set_cursor(0, { 2, 0 })
drawing.redraw(front_buffer)
check(not on_row(front_buffer, 1, function(mark)
  return mark.details.hl_group == 'CompmdFrontmatter'
end), 'its lines show as written while the cursor is in it')

-- A box whose opener goes on over a continuation line (`::: +`): its opener and closer as written, and the gutter
-- before the lines between them only.
local boxed = folder .. '/boxed.comp.md'
vim.fn.writefile({ '::: box {padding=s}', '::: + gap=m', 'Inside.', '::: /box', '', 'After.' }, boxed)
vim.cmd.edit(boxed)
local boxed_buffer = vim.api.nvim_get_current_buf()
vim.api.nvim_win_set_cursor(0, { 6, 0 })
local function boxed_lines()
  return table.concat(drawn_lines(boxed_buffer), ' / ')
end
check(vim.wait(20000, function()
  return gutter_on(boxed_buffer, 2)
end, 50), 'a box has its gutter on the line inside: ' .. boxed_lines())
check(
  not gutter_on(boxed_buffer, 1) and not gutter_on(boxed_buffer, 3),
  'and none on its continuation line or its closer'
)
check(
  vim.deep_equal(drawn_lines(boxed_buffer), { '::: box {padding=s}', '::: + gap=m', '│ Inside.', '::: /box', '', 'After.' }),
  'its lines as written, with no borders: ' .. boxed_lines()
)

-- A table in a box: its borders after the gutter, as its rows are.
local boxed_table = folder .. '/boxed-table.comp.md'
vim.fn.writefile({ '::: box', '| Port | Boats |', '| --- | --- |', '| Hull | 3 |', '::: /box', '', 'After.' }, boxed_table)
vim.cmd.edit(boxed_table)
local boxed_table_buffer = vim.api.nvim_get_current_buf()
vim.api.nvim_win_set_cursor(0, { 7, 0 })
check(vim.wait(20000, function()
  return vim.deep_equal(drawn_lines(boxed_table_buffer), {
    '::: box',
    '│ ┌──────┬───────┐',
    '│ │ Port │ Boats │',
    '│ ├──────┼───────┤',
    '│ │ Hull │ 3     │',
    '│ └──────┴───────┘',
    '::: /box',
    '',
    'After.',
  })
end, 50), 'a table in a box lines up, its borders after the gutter: ' .. table.concat(drawn_lines(boxed_table_buffer), ' / '))

-- What is wider than the window: a table laid out to fit it, its cells wrapped in narrowed columns; a line in a box
-- left to wrap as Neovim wraps it, its gutter before it, as render-markdown.nvim leaves a quote's; the cursor's line
-- shows as written.
local wide = folder .. '/wide.comp.md'
local long = 'The harbour wakes before the boats go out, and the gulls follow the first of them past the bar.'
vim.fn.writefile({ 'Wide.', '', '| Port | Notes |', '| ---- | ----- |', '| Hull | ' .. long .. ' |', '', '::: box', long, '::: /box' }, wide)
vim.cmd.edit(wide)
local wide_buffer = vim.api.nvim_get_current_buf()
vim.api.nvim_win_set_cursor(0, { 1, 0 })
local window_width = vim.api.nvim_win_get_width(0)
local function wide_lines()
  return table.concat(drawn_lines(wide_buffer), ' / ')
end
local function laid_out()
  local lines = drawn_lines(wide_buffer)
  local bottom = vim.iter(ipairs(lines)):find(function(_, line)
    return line:find('└', 1, true) == 1
  end)
  local narrow = bottom ~= nil and vim.iter({ unpack(lines, 3, bottom) }):all(function(line)
    return vim.fn.strdisplaywidth(line) <= window_width
  end)
  return narrow and lines[3]:find('┌', 1, true) == 1 and vim.list_contains(lines, '│ ' .. long)
end
check(vim.wait(20000, laid_out, 50), 'what is wider than the window is laid out to fit it: ' .. wide_lines())
vim.api.nvim_win_set_cursor(0, { 5, 0 })
drawing.redraw(wide_buffer)
check(
  vim.list_contains(drawn_lines(wide_buffer), '| Hull | ' .. long .. ' |'),
  "the laid-out table shows as written while the cursor is in it: " .. wide_lines()
)

-- A code block where it is written: its fence marks set back, its language coloured, its code left to Neovim.
local fenced = folder .. '/fenced.md'
vim.fn.writefile({ 'Code:', '', '```lua', 'local tide = 3', '```' }, fenced)
vim.cmd.edit(fenced)
local fenced_buffer = vim.api.nvim_get_current_buf()
vim.api.nvim_win_set_cursor(0, { 1, 0 })
local styled = function(row, group)
  return on_row(fenced_buffer, row, function(mark)
    return mark.details.hl_group == group
  end)
end
check(vim.wait(20000, function()
  return styled(2, 'CompmdCodeFence')
end, 50) and styled(2, 'CompmdCodeLanguage') and styled(4, 'CompmdCodeFence'), "a code block's fences are set back and its language coloured")
check(#vim.tbl_filter(function(mark)
  return mark.row == 3
end, marks(fenced_buffer)) == 0 and drawn_lines(fenced_buffer)[3] == '```lua', 'its code and fences are as written')
-- Neovim's Markdown query hides a code block's fences and language at the drawing's `conceallevel`, on the cursor's
-- line too; a drawn buffer's highlighting leaves them shown.
check(
  vim.deep_equal(drawn_lines(fenced_buffer), { 'Code:', '', '```lua', 'local tide = 3', '```' }),
  "in a .md file Neovim's highlighting doesn't hide the fences: " .. table.concat(drawn_lines(fenced_buffer), ' / ')
)
local block_query = vim.treesitter.highlighter.active[fenced_buffer]:get_query('markdown'):query()
check(block_query ~= nil and not block_query.has_conceal_line, "the block query hides no lines")
vim.api.nvim_win_set_cursor(0, { 3, 0 })
drawing.redraw(fenced_buffer)
check(drawn_lines(fenced_buffer)[3] == '```lua', "and the fence shows on the cursor's line")

-- Insert mode is drawn too, by default, the cursor's line giving way as in normal mode.
local front_client = vim.lsp.get_clients({ bufnr = front_buffer, name = 'compmd' })[1]
check(
  front_client ~= nil and vim.deep_equal(drawing.modes(front_client), { 'n', 'i', 'c', 't' }),
  'normal, insert, command and terminal modes are drawn by default'
)

for _, running in ipairs(vim.lsp.get_clients({ name = 'compmd' })) do
  running:stop(true)
end
if #failures > 0 then
  print(#failures .. ' failed')
  os.exit(1)
end
print('all hold')
os.exit(0)
