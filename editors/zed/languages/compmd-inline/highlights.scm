; Markdown's inlines, with Zed's names, as Zed's Markdown-Inline highlights them.

(code_span) @text.literal

(emphasis) @emphasis

(strong_emphasis) @emphasis.strong

[
  (link_label)
  (link_text)
  (link_title)
  (image_description)
] @link_text

[
  (link_destination)
  (uri_autolink)
  (email_autolink)
] @link_uri

[
  (backslash_escape)
  (hard_line_break)
] @string.escape

[
  (entity_reference)
  (numeric_character_reference)
] @string.special

; CompMD's, with Zed's names for the captures of compmd-grammars' syntax/tokens.json.

(inline_component
  (component_marker) @punctuation.special)

(component_name) @tag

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

(wiki_link
  (link_destination) @link_uri)

(wiki_link
  (link_text) @link_text)

(latex_block) @text.literal
