/**
 * The wireframe language (LANGUAGE.md, *Grammar*) as a tree-sitter grammar, for highlighting: one part per line, its
 * name, then its arguments. Which lines are whose children is set by their indentation, which highlighting doesn't
 * need, so the grammar reads lines and leaves the nesting to the pack's parser.
 */
export default grammar({
  name: "wireframe",

  // Indentation and the spaces between arguments; a line break ends a line.
  extras: () => [/[ \t]/],

  rules: {
    // Lines, each a comment, a part or blank, between line breaks.
    source: ($) => seq(optional($._line), repeat(seq($._line_break, optional($._line)))),

    _line: ($) => choice($.comment, $.part),

    _line_break: () => /\r?\n/,

    comment: () => token(seq("#", /[^\r\n]*/)),

    part: ($) => seq(field("name", $.identifier), repeat($._argument), optional(":")),

    _argument: ($) => choice($.string, $.range, $.number, $.attribute, $.flag),

    attribute: ($) => seq(field("key", $.identifier), "=", field("value", choice($.string, $.range, $.number, $.word))),

    flag: ($) => $.identifier,

    word: ($) => $.identifier,

    identifier: () => /[A-Za-z][A-Za-z0-9_-]*/,

    string: () => token(seq('"', repeat(choice(/[^"\\\r\n]/, /\\[n"\\]/)), '"')),

    number: () => /\d+(\.\d+)?(px|%|fr)?/,

    range: () => /\d+-\d+/,
  },
});
