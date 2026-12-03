; CEL (spec §8.2), with Zed's names. Zed takes a later pattern over an earlier one, so the specific come last.

(identifier) @variable

((identifier) @variable.special
  (#eq? @variable.special "md"))

(member_expression
  member: (identifier) @property)

(call_expression
  function: (identifier) @function)

(call_expression
  function: (member_expression
    member: (identifier) @function))

(number) @number

(string) @string

(bytes) @string.special

[
  (true)
  (false)
] @boolean

(null) @constant

(comment) @comment

[
  "||"
  "&&"
  "=="
  "!="
  "<"
  "<="
  ">"
  ">="
  "+"
  "-"
  "*"
  "/"
  "%"
  "!"
  "?"
  ":"
] @operator

"in" @keyword

[
  "("
  ")"
  "["
  "]"
  "{"
  "}"
] @punctuation.bracket

[
  ","
  "."
] @punctuation.delimiter
