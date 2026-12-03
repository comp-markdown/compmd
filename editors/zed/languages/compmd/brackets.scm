; Matching brackets: a param list's braces, a fallback's brackets, an expression's parentheses.

(param_list
  "{" @open
  "}" @close)

(fallback
  "[" @open
  "]" @close)

(expression
  "(" @open
  ")" @close)
