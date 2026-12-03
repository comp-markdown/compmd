; The wireframe language's highlights: a part's name, an attribute's key and value, a flag, strings, numbers, comments.

(comment) @comment

(part name: (identifier) @tag)

(attribute key: (identifier) @attribute)
(attribute "=" @operator)
(attribute value: (word) @string.special)

(flag) @constant

(string) @string
(number) @number
(range) @number

(part ":" @punctuation.delimiter)
