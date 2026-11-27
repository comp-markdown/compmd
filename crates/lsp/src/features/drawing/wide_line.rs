//! A line in a container wider than the window with its gutters, laid out to fit it ([a document drawn in the
//! editor], decision 15): what is drawn before the container's column (the gutters, the indentation) on every row,
//! and the rest word-wrapped to the width left.
//!
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

use super::drawn_line::{self, drawn_line, split_at};
use super::mark::{Drawn, Segment};
use super::source::Source;
use super::word_wrap::wrap;

/// The rows of `line`, in a container at `column`, drawn by `marks` and laid out to `width`; `None` when it fits, or
/// its gutters leave no room.
pub(crate) fn fit(
    source: &Source,
    (line, column): (usize, usize),
    marks: &[&Drawn],
    width: usize,
) -> Option<Vec<Vec<Segment>>> {
    let drawn = drawn_line(source, line, marks.iter().copied());
    if drawn_line::width(&drawn) <= width {
        return None;
    }
    let (gutters, rest) = split_at(&drawn, column);
    let room = width
        .checked_sub(drawn_line::width(gutters))
        .filter(|room| *room > 0)?;
    let rows = wrap(rest, room)
        .into_iter()
        .map(|row| {
            let mut chars = gutters.to_vec();
            chars.extend(row);
            drawn_line::segments(&chars)
        })
        .collect();
    Some(rows)
}
