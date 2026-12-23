//! A table wider than the window, laid out to fit it ([a document drawn in the editor], decision 15): each column's
//! natural width is its widest cell's and its least its longest word's; the widest column is narrowed a cell at a time
//! until the table fits, and each cell is word-wrapped in its column, aligned as the column is. The rows are the top
//! border, the rows each as tall as its tallest cell, the delimiter row and the bottom border, at the new widths,
//! each after what is drawn before the table on its line (a container's gutter, a quote's bar). When the least widths
//! don't fit, columns are narrowed on, down to one cell, and a word wider than its column is broken. A table whose
//! rows aren't each a pipe, cells and a pipe, or whose columns at one cell each don't fit, isn't laid out.
//!
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

use compmd::tree::Align;

use super::drawn_line::{self, DrawnChar, drawn_line, split_at, styled};
use super::mark::{MarkDrawing, Segment};
use super::planner::Part;
use super::source::Source;
use super::style;
use super::table::{self, BOTTOM, DELIMITER, Ends, TOP};
use super::value_widths::ValueWidths;
use super::word_wrap::{longest_word, wrap};

/// A table that may be laid out: its lines, the column it starts at, its columns' alignments, and the part its
/// marks draw.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct WideTable {
    pub(crate) first: usize,
    pub(crate) last: usize,
    pub(crate) column: usize,
    pub(crate) align: Vec<Option<Align>>,
    pub(crate) part: Part,
}

/// A row of the table as written: what is drawn before the table on its line, and its cells.
struct Row<'a> {
    prefix: Vec<DrawnChar<'a>>,
    cells: Vec<Vec<DrawnChar<'a>>>,
}

/// What a layout is drawn with: the window's width, whether the table has borders, the glyphs, and the room the
/// client's inlay hints take on the table's lines as written (the laid-out rows show none).
pub(crate) struct Fitting<'g> {
    pub(crate) width: usize,
    pub(crate) borders: bool,
    pub(crate) glyph: &'g dyn Fn(&str) -> String,
    pub(crate) values: &'g ValueWidths,
}

impl WideTable {
    /// The rows of the table laid out to `fitting`, drawn by `marks`; `None` when it fits as written, or can't be
    /// laid out.
    pub(crate) fn fit(
        &self,
        source: &Source,
        marks: &[&MarkDrawing],
        fitting: &Fitting,
    ) -> Option<Vec<Vec<Segment>>> {
        let lines: Vec<Vec<DrawnChar>> = (self.first..=self.last)
            .map(|line| drawn_line(source, line, marks.iter().copied()))
            .collect();
        let fits = |(line, drawn): (usize, &Vec<DrawnChar>)| {
            let values = fitting.values.between(line, 0, source.len(line));
            drawn_line::width(drawn) + values <= fitting.width
        };
        if (self.first..=self.last).zip(&lines).all(fits) {
            return None;
        }
        let mut rows = Vec::new();
        for (line, drawn) in (self.first..=self.last).zip(&lines) {
            let (prefix, rest) = split_at(drawn, self.column);
            let cells = if line == self.first + 1 {
                Vec::new()
            } else {
                self.cells(source, line, rest)?
            };
            rows.push(Row {
                prefix: prefix.to_vec(),
                cells,
            });
        }
        let widths = self.widths(&rows, fitting.width)?;
        Some(self.laid_out(&rows, &widths, fitting))
    }

    /// The cells of the row on `line`, from its characters `rest` after what is drawn before the table, trimmed;
    /// `None` when it doesn't start and end with a pipe, or has another number of cells than the table's columns.
    fn cells<'a>(
        &self,
        source: &Source,
        line: usize,
        rest: &[DrawnChar<'a>],
    ) -> Option<Vec<Vec<DrawnChar<'a>>>> {
        let pipes = table::pipes(source, (line, self.column));
        let ends_with_pipe = pipes
            .last()
            .is_some_and(|&at| at + 1 == source.trimmed_len(line));
        if pipes.first() != Some(&self.column)
            || !ends_with_pipe
            || pipes.len() != self.align.len() + 1
        {
            return None;
        }
        let cells = pipes
            .windows(2)
            .map(|pair| {
                let inside: Vec<DrawnChar> = rest
                    .iter()
                    .filter(|drawn| pair[0] < drawn.column && drawn.column < pair[1])
                    .copied()
                    .collect();
                trimmed(&inside).to_vec()
            })
            .collect();
        Some(cells)
    }

    /// Each column's width for the table to fit `width`: the natural widths, the widest narrowed a cell at a time down
    /// to its least, then, when those don't fit, down to one cell, its words broken; `None` when even one cell each
    /// doesn't fit.
    fn widths(&self, rows: &[Row], width: usize) -> Option<Vec<usize>> {
        let columns = self.align.len();
        let rows_with_cells = rows.iter().filter(|row| !row.cells.is_empty());
        let mut natural = vec![0; columns];
        let mut least = vec![1; columns];
        for row in rows_with_cells {
            for (column, cell) in row.cells.iter().enumerate() {
                natural[column] = natural[column].max(drawn_line::width(cell));
                least[column] = least[column].max(longest_word(cell));
            }
        }
        let prefix = rows
            .iter()
            .map(|row| drawn_line::width(&row.prefix))
            .max()
            .unwrap_or(0);
        let total = |widths: &[usize]| prefix + widths.iter().sum::<usize>() + 3 * columns + 1;
        let one_cell = vec![1; columns];
        if total(&one_cell) > width {
            return None;
        }
        let mut widths: Vec<usize> = natural.iter().zip(&least).map(|(n, l)| *n.max(l)).collect();
        for floor in [&least, &one_cell] {
            while total(&widths) > width {
                let Some(widest) = (0..columns)
                    .filter(|&column| widths[column] > floor[column])
                    .max_by_key(|&column| (widths[column], std::cmp::Reverse(column)))
                else {
                    break;
                };
                widths[widest] -= 1;
            }
        }
        Some(widths)
    }

    /// The table's rows at `widths`.
    fn laid_out(&self, rows: &[Row], widths: &[usize], fitting: &Fitting) -> Vec<Vec<Segment>> {
        let glyph = fitting.glyph;
        let mut drawn = Vec::new();
        let first_prefix = rows
            .first()
            .map(|row| row.prefix.as_slice())
            .unwrap_or_default();
        let last_prefix = rows
            .last()
            .map(|row| row.prefix.as_slice())
            .unwrap_or_default();
        if fitting.borders {
            drawn.push(rule(first_prefix, widths, TOP, glyph));
        }
        for row in rows {
            if row.cells.is_empty() {
                drawn.push(rule(&row.prefix, widths, DELIMITER, glyph));
            } else {
                drawn.extend(self.row_lines(row, widths, glyph));
            }
        }
        if fitting.borders {
            drawn.push(rule(last_prefix, widths, BOTTOM, glyph));
        }
        drawn
            .iter()
            .map(|chars| drawn_line::segments(chars))
            .collect()
    }

    /// A row's lines: its cells wrapped in their columns, as many lines as its tallest cell needs.
    fn row_lines<'a>(
        &self,
        row: &Row<'a>,
        widths: &[usize],
        glyph: &dyn Fn(&str) -> String,
    ) -> Vec<Vec<DrawnChar<'a>>> {
        let wrapped: Vec<Vec<Vec<DrawnChar>>> = row
            .cells
            .iter()
            .zip(widths)
            .map(|(cell, &width)| wrap(cell, width))
            .collect();
        let height = wrapped.iter().map(Vec::len).max().unwrap_or(1);
        let pipe = glyph("box.vertical");
        (0..height)
            .map(|at| {
                let mut line = row.prefix.clone();
                line.extend(styled(&pipe, style::TABLE_BORDER));
                for ((cell, &width), align) in wrapped.iter().zip(widths).zip(&self.align) {
                    let text = cell.get(at).map(Vec::as_slice).unwrap_or_default();
                    line.extend(styled(" ", style::TEXT));
                    line.extend(aligned(text, width, *align));
                    line.extend(styled(" ", style::TEXT));
                    line.extend(styled(&pipe, style::TABLE_BORDER));
                }
                line
            })
            .collect()
    }
}

/// A rule across the table at `widths`, after `prefix`, with the glyphs `ends`.
fn rule<'a>(
    prefix: &[DrawnChar<'a>],
    widths: &[usize],
    [left, cross, right]: Ends,
    glyph: &dyn Fn(&str) -> String,
) -> Vec<DrawnChar<'a>> {
    let horizontal = glyph("box.horizontal");
    let spans: Vec<String> = widths
        .iter()
        .map(|width| horizontal.repeat(width + 2))
        .collect();
    let text = format!(
        "{}{}{}",
        glyph(left),
        spans.join(&glyph(cross)),
        glyph(right)
    );
    let mut line = prefix.to_vec();
    line.extend(styled(&text, style::TABLE_BORDER));
    line
}

/// `text` padded to `width` as `align` says: to the left unless right or centre.
fn aligned<'a>(text: &[DrawnChar<'a>], width: usize, align: Option<Align>) -> Vec<DrawnChar<'a>> {
    let extra = width.saturating_sub(drawn_line::width(text));
    let (before, after) = match align {
        Some(Align::Right) => (extra, 0),
        Some(Align::Center) => (extra / 2, extra - extra / 2),
        _ => (0, extra),
    };
    let mut line = styled(&" ".repeat(before), style::TEXT);
    line.extend_from_slice(text);
    line.extend(styled(&" ".repeat(after), style::TEXT));
    line
}

/// `chars` without the spaces they start and end with.
fn trimmed<'c, 'a>(chars: &'c [DrawnChar<'a>]) -> &'c [DrawnChar<'a>] {
    let start = chars.iter().take_while(|drawn| drawn.is_space()).count();
    let end = chars.len()
        - chars[start..]
            .iter()
            .rev()
            .take_while(|drawn| drawn.is_space())
            .count();
    &chars[start..end]
}
