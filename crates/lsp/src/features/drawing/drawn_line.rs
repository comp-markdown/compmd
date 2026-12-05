//! A line as the plan draws it ([a document drawn in the editor], decision 15): its characters with the marks on it
//! applied (what is hidden left out, a replacement's or an insert's text in its place, each character in its mark's
//! style), so that a `block` shows it as the line would be shown. Each character keeps the column it stands at in the
//! source, so a table's cells are found by their pipes.
//!
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

use std::collections::BTreeMap;

use lsp_types::Range;
use unicode_width::UnicodeWidthChar;

use super::line_span::lsp_line;
use super::mark::{MarkDrawing, Segment};
use super::source::Source;
use super::style;

/// A character drawn: itself, its style (none for the text's own), the source column it stands at, and where it comes
/// from.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct DrawnChar<'a> {
    pub(crate) character: char,
    pub(crate) style: Option<&'a str>,
    pub(crate) column: usize,
    pub(crate) origin: Origin,
}

/// Where a drawn character comes from.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Origin {
    /// The source's text.
    Text,
    /// An `insert`'s text, before the column it is at.
    Insert,
    /// A `replace`'s text, in place of what it covers.
    Replacement,
}

impl DrawnChar<'_> {
    /// Its width in display cells.
    pub(crate) fn width(self) -> usize {
        self.character.width().unwrap_or(0)
    }

    /// Whether it is a space or a tab.
    pub(crate) const fn is_space(self) -> bool {
        matches!(self.character, ' ' | '\t')
    }
}

/// The characters of `line` of `source` as `marks` draw them, in order.
pub(crate) fn drawn_line<'a>(
    source: &Source,
    line: usize,
    marks: impl IntoIterator<Item = &'a MarkDrawing>,
) -> Vec<DrawnChar<'a>> {
    let text: Vec<char> = source.line(line).chars().collect();
    let mut styles: Vec<Option<&'a str>> = vec![None; text.len()];
    let mut hidden = vec![false; text.len()];
    let mut inserted: BTreeMap<usize, Vec<DrawnChar<'a>>> = BTreeMap::new();
    let mut insert = |column: usize, text: &str, style: &'a str, origin: Origin| {
        let at = inserted.entry(column).or_default();
        at.extend(text.chars().map(|character| DrawnChar {
            character,
            style: Some(style),
            column,
            origin,
        }));
    };
    for drawn in marks {
        match drawn {
            MarkDrawing::Style { range, style, .. } => {
                for column in columns(source, line, range) {
                    styles[column] = Some(style);
                }
            }
            MarkDrawing::Hide { range } => {
                columns(source, line, range).for_each(|at| hidden[at] = true);
            }
            MarkDrawing::Replace { range, text, style } => {
                let mut covered = columns(source, line, range).peekable();
                if let Some(&start) = covered.peek() {
                    insert(start, text, style, Origin::Replacement);
                }
                covered.for_each(|at| hidden[at] = true);
            }
            MarkDrawing::Insert {
                position,
                text,
                style,
            } if position.line as usize == line => {
                insert(source.column(*position), text, style, Origin::Insert);
            }
            _ => {}
        }
    }
    let mut drawn = Vec::new();
    for (column, &character) in text.iter().enumerate() {
        if let Some(before) = inserted.remove(&column) {
            drawn.extend(before);
        }
        if !hidden[column] {
            drawn.push(DrawnChar {
                character,
                style: styles[column],
                column,
                origin: Origin::Text,
            });
        }
    }
    drawn.extend(inserted.into_values().flatten());
    drawn
}

/// The columns of `line` that `range` covers.
fn columns(source: &Source, line: usize, range: &Range) -> std::ops::Range<usize> {
    let lsp_line = lsp_line(line);
    if range.start.line > lsp_line || range.end.line < lsp_line {
        return 0..0;
    }
    let start = if range.start.line < lsp_line {
        0
    } else {
        source.column(range.start)
    };
    let end = if range.end.line > lsp_line {
        source.len(line)
    } else {
        source.column(range.end)
    };
    start..end.max(start)
}

/// The width of `chars` in display cells.
pub(crate) fn width(chars: &[DrawnChar]) -> usize {
    chars.iter().map(|drawn| drawn.width()).sum()
}

/// `chars` split where the source's column `column` starts: what is drawn before it (the text before it, and what an
/// `insert` puts there, a gutter), then the rest (a replacement there is the rest's).
pub(crate) fn split_at<'c, 'a>(
    chars: &'c [DrawnChar<'a>],
    column: usize,
) -> (&'c [DrawnChar<'a>], &'c [DrawnChar<'a>]) {
    let at = chars
        .iter()
        .position(|drawn| drawn.origin != Origin::Insert && drawn.column >= column)
        .unwrap_or(chars.len());
    chars.split_at(at)
}

/// `chars` as segments: each run of one style a segment, the text's own in [`style::TEXT`].
pub(crate) fn segments(chars: &[DrawnChar]) -> Vec<Segment> {
    let mut segments: Vec<Segment> = Vec::new();
    for drawn in chars {
        let style = drawn.style.unwrap_or(style::TEXT);
        match segments.last_mut() {
            Some(last) if last.style == style => last.text.push(drawn.character),
            _ => segments.push(Segment::new(drawn.character.to_string(), style)),
        }
    }
    segments
}

/// `text` in `style`, as what a layout adds: a border, the spaces that pad a cell.
pub(crate) fn styled<'a>(text: &str, style: &'a str) -> Vec<DrawnChar<'a>> {
    text.chars()
        .map(|character| DrawnChar {
            character,
            style: Some(style),
            column: 0,
            origin: Origin::Insert,
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use lsp_types::Position;

    use super::*;
    use crate::encoding::Encoding;

    fn range(line: u32, from: u32, to: u32) -> Range {
        Range::new(Position::new(line, from), Position::new(line, to))
    }

    fn text(chars: &[DrawnChar]) -> String {
        chars.iter().map(|drawn| drawn.character).collect()
    }

    #[test]
    fn a_line_is_drawn_with_its_marks_applied() {
        let source = Source::new("# Tide `low` |", Encoding::Utf16);
        let marks = [
            MarkDrawing::Replace {
                range: range(0, 0, 2),
                text: "◎ ".into(),
                style: "compmd.heading.1".into(),
            },
            MarkDrawing::Style {
                range: range(0, 7, 12),
                style: "compmd.code.inline".into(),
                whole_line: false,
            },
            MarkDrawing::Hide {
                range: range(0, 7, 8),
            },
            MarkDrawing::Insert {
                position: Position::new(0, 14),
                text: "!".into(),
                style: "s".into(),
            },
            MarkDrawing::Insert {
                position: Position::new(1, 0),
                text: "elsewhere".into(),
                style: "s".into(),
            },
        ];
        let drawn = drawn_line(&source, 0, &marks);
        assert_eq!(text(&drawn), "◎ Tide low` |!");
        assert_eq!(
            segments(&drawn),
            [
                Segment::new("◎ ", "compmd.heading.1"),
                Segment::new("Tide ", style::TEXT),
                Segment::new("low`", "compmd.code.inline"),
                Segment::new(" |", style::TEXT),
                Segment::new("!", "s"),
            ]
        );
        assert_eq!(width(&drawn), 14);
    }

    #[test]
    fn a_mark_over_several_lines_covers_its_part_of_each() {
        let source = Source::new("ab\ncd\nef", Encoding::Utf8);
        let across = Range::new(Position::new(0, 1), Position::new(2, 1));
        let marks = [MarkDrawing::Hide { range: across }];
        assert_eq!(text(&drawn_line(&source, 0, &marks)), "a");
        assert_eq!(text(&drawn_line(&source, 1, &marks)), "");
        assert_eq!(text(&drawn_line(&source, 2, &marks)), "f");
    }

    #[test]
    fn a_line_splits_where_a_source_column_starts_after_what_was_put_before_it() {
        let source = Source::new("  ab", Encoding::Utf8);
        let marks = [MarkDrawing::Insert {
            position: Position::new(0, 2),
            text: "│ ".into(),
            style: "s".into(),
        }];
        let drawn = drawn_line(&source, 0, &marks);
        let (before, rest) = split_at(&drawn, 2);
        assert_eq!((text(before), text(rest)), ("  │ ".into(), "ab".into()));
        assert_eq!(text(split_at(&drawn, 9).0), "  │ ab");
        assert_eq!(text(&styled("ok", "s")), "ok");
        let piped = Source::new("| a |", Encoding::Utf8);
        let pipe = [
            MarkDrawing::Insert {
                position: Position::new(0, 0),
                text: "│ ".into(),
                style: "s".into(),
            },
            MarkDrawing::Replace {
                range: range(0, 0, 1),
                text: "┃".into(),
                style: "s".into(),
            },
        ];
        let drawn = drawn_line(&piped, 0, &pipe);
        let (before, rest) = split_at(&drawn, 0);
        assert_eq!(
            (text(before), text(rest)),
            ("│ ".into(), "┃ a |".into()),
            "a replacement at the column is the rest's"
        );
    }
}
