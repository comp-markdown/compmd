//! The plan's last step for a window that wraps ([a document drawn in the editor], decision 15): each table wider
//! than the window becomes a `block`, its rows laid out to fit, in place of the marks on its lines. Any other line
//! wider than the window wraps as the editor wraps it, as render-markdown.nvim leaves it.
//!
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

use super::line_span::LineSpan;
use super::mark::{Mark, MarkDrawing, Segment};
use super::planner::Part;
use super::source::Source;
use super::wide_table::{Fitting, WideTable};
use crate::settings::Reveal;

/// What may be laid out: the tables.
#[derive(Debug, Default)]
pub(crate) struct WideTables {
    pub(crate) tables: Vec<WideTable>,
}

/// `marks` with each table wider than `fitting`'s window laid out as a `block`, which gives way by `reveal`.
pub(crate) fn lay_out(
    mut marks: Vec<Mark>,
    wide: &WideTables,
    source: &Source,
    (fitting, reveal): (&Fitting, Reveal),
) -> Vec<Mark> {
    let mut blocks = Vec::new();
    for table in &wide.tables {
        let lines = LineSpan::of(table.first, table.last);
        let fitted = table.fit(source, &on(&marks, lines), fitting);
        if let Some(rows) = fitted {
            marks.retain(|mark| !lines.covers(mark.drawn.lines()));
            blocks.push(block(lines, rows, revealed(table.part, reveal)));
        }
    }
    marks.extend(blocks);
    marks
}

/// What of `marks` is drawn on `lines`.
fn on(marks: &[Mark], lines: LineSpan) -> Vec<&MarkDrawing> {
    marks
        .iter()
        .map(|mark| &mark.drawn)
        .filter(|drawn| drawn.lines().meets(lines))
        .collect()
}

/// A table's block gives way as its marks would; with `render.reveal` off, on its own lines all the same, as its
/// text is hidden whole.
const fn revealed(part: Part, reveal: Reveal) -> LineSpan {
    match reveal {
        Reveal::Element => part.element,
        Reveal::Line | Reveal::Off => part.own,
    }
}

fn block(lines: LineSpan, rows: Vec<Vec<Segment>>, reveal: LineSpan) -> Mark {
    Mark {
        drawn: MarkDrawing::Block { lines, rows },
        reveal: Some(reveal),
    }
}
