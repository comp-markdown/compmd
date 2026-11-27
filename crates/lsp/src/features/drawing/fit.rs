//! The plan's last step for a window that wraps ([a document drawn in the editor], decision 15): each table and each
//! line in a container that is wider than the window becomes a `block`, its rows laid out to fit, in place of the
//! marks on its lines. A table comes first; a line of a table is never laid out as a line. A line that a `line` of
//! its own is drawn on, or that is hidden whole, is left as it is.
//!
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

use std::collections::BTreeMap;

use super::line_span::LineSpan;
use super::mark::{Drawn, Mark, Segment};
use super::planner::Part;
use super::source::Source;
use super::wide_line;
use super::wide_table::{Fitting, WideTable};
use crate::settings::Reveal;

/// What may be laid out: the tables, and the lines in containers with the column of their innermost container.
#[derive(Debug, Default)]
pub(crate) struct Wide {
    pub(crate) tables: Vec<WideTable>,
    pub(crate) lines: BTreeMap<usize, usize>,
}

/// `marks` with what is wider than `fitting`'s window laid out as `block`s, which give way by `reveal`.
pub(crate) fn lay_out(
    mut marks: Vec<Mark>,
    wide: &Wide,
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
    for (&line, &column) in &wide.lines {
        let lines = LineSpan::one(line);
        let in_table = wide
            .tables
            .iter()
            .any(|table| LineSpan::of(table.first, table.last).meets(lines));
        let fitted = {
            let marks_on = on(&marks, lines);
            let apart = marks_on.iter().any(|drawn| stands_apart(drawn));
            (!in_table && !apart)
                .then(|| wide_line::fit(source, (line, column), &marks_on, fitting.width))
                .flatten()
        };
        if let Some(rows) = fitted {
            marks.retain(|mark| mark.drawn.lines() != lines);
            blocks.push(block(lines, rows, lines));
        }
    }
    marks.extend(blocks);
    marks
}

/// What of `marks` is drawn on `lines`.
fn on(marks: &[Mark], lines: LineSpan) -> Vec<&Drawn> {
    marks
        .iter()
        .map(|mark| &mark.drawn)
        .filter(|drawn| drawn.lines().meets(lines))
        .collect()
}

/// Whether `drawn` keeps its line out of a layout: a line of its own, a hiding of whole lines, a block.
fn stands_apart(drawn: &Drawn) -> bool {
    match drawn {
        Drawn::Line { .. } | Drawn::Block { .. } => true,
        Drawn::Hide { range } => range.end.line > range.start.line,
        _ => false,
    }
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
        drawn: Drawn::Block { lines, rows },
        reveal: Some(reveal),
    }
}
