; Markdown's blocks, with Zed's names, as Zed's Markdown highlights them.

[
  (atx_heading)
  (setext_heading)
] @title

[
  (list_marker_plus)
  (list_marker_minus)
  (list_marker_star)
  (list_marker_dot)
  (list_marker_parenthesis)
] @punctuation.list_marker

[
  (block_continuation)
  (block_quote_marker)
  (thematic_break)
] @punctuation

(pipe_table_header
  "|" @punctuation)

(pipe_table_row
  "|" @punctuation)

(pipe_table_delimiter_row
  "|" @punctuation)

(pipe_table_delimiter_cell) @punctuation

[
  (indented_code_block)
  (fenced_code_block)
] @text.literal

(info_string
  (language) @label)

(link_destination) @link_uri

[
  (link_title)
  (link_label)
] @link_text

(backslash_escape) @string.escape

; CompMD's, with Zed's names for the captures of compmd-grammars' syntax/tokens.json. Zed takes a later pattern over
; an earlier one, so the specific come last.

(frontmatter_key) @keyword

(component_marker) @punctuation.special

(container_closer
  "/" @punctuation.special)

(component_slot
  "#" @punctuation.special)

(param_continuation
  "+" @punctuation.special)

(component_name) @tag

(slot_name) @label

(fallback
  [
    "["
    "]"
  ] @punctuation.bracket)

(param_list
  [
    "{"
    "}"
  ] @punctuation.bracket)

(param_key
  (param_name) @attribute)

(breakpoint) @attribute

(param
  [
    "."
    (class_name)
  ] @attribute)

(param
  [
    "#"
    (id_name)
  ] @attribute)

(param
  "=" @operator)

(param_key
  ":" @operator)

(string) @string

(string_escape) @string.escape

(bare_value) @string.special

; A definition's name, `card` of `component=card`, is a component's name, not a bare value.
((info_string
  (param
    key: (param_key
      name: (param_name) @_key)
    value: (bare_value) @tag))
  (#eq? @_key "component"))

; A function's name, `slug` of `function=slug` (spec §7.9), the same way.
((info_string
  (param
    key: (param_key
      name: (param_name) @_key)
    value: (bare_value) @function))
  (#eq? @_key "function"))

(expression
  [
    "("
    ")"
  ] @punctuation.special)

(interpolation
  [
    "{{"
    "}}"
  ] @punctuation.special)

(interpolation_path) @variable

(definition_separator) @punctuation.delimiter
