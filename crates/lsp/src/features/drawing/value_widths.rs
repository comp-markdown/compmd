//! The room the values shown as inlay hints take on a document's lines ([a document drawn in the editor], decisions 7
//! and 9): the editor draws them, not the plan, and a table's cells are padded with them counted.
//!
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

use compmd::Processor;
use compmd::processor::Expanded;
use compmd::tokens::SyntaxToken;
use unicode_width::UnicodeWidthStr;

use crate::features::inlay_hints::value_hints;

/// The space an editor draws before a hint (`paddingLeft`).
const PADDING: usize = 1;

/// Where a hint is drawn, its line and column from 0, and its width in display cells with its padding.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct HintWidth {
    line: usize,
    column: usize,
    width: usize,
}

/// The widths of a document's hints; empty for an editor that shows none.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub(crate) struct ValueWidths(Vec<HintWidth>);

impl ValueWidths {
    /// The widths of the hints of `processor`'s document, whose tokens are `tokens`.
    pub(crate) fn of(processor: &Processor<Expanded>, tokens: &[SyntaxToken]) -> Self {
        let widths = value_hints(processor, tokens)
            .into_iter()
            .map(|(end, value)| HintWidth {
                line: end.line.saturating_sub(1),
                column: end.column.saturating_sub(1),
                width: PADDING + value.label.width(),
            })
            .collect();
        Self(widths)
    }

    /// The width of the hints on `line` after its column `from`, up to and at `to`: a hint is drawn after the text
    /// that ends at its column.
    pub(crate) fn between(&self, line: usize, from: usize, to: usize) -> usize {
        self.0
            .iter()
            .filter(|hint| hint.line == line && from < hint.column && hint.column <= to)
            .map(|hint| hint.width)
            .sum()
    }
}
