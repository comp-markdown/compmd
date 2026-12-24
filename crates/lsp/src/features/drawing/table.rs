//! A table ([a document drawn in the editor], decisions 3, 5, 7 and 11), drawn as render-markdown.nvim draws one: each
//! `|` replaced by `│`, each cell padded with spaces to its column's widest cell as shown, whether its text is aligned
//! or not, the delimiter row replaced by `├─┼─┤` at the columns' widths, and, with `table.borders`, a border above it
//! and below it, each a `line`, where it is as wide as the row it is drawn on, after the row's gutter. Each row's marks give way on its line,
//! so a cell is edited raw. Where the client draws no `replace`, the pipes and the delimiter row are styled; where it
//! draws no `line`, there are no borders, and no `insert`, no padding. A table wider than a window that wraps is laid
//! out to fit it (decision 15, [`WideTable`]).
//!
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

use compmd::tree::{Align, Node, Table};
use unicode_width::UnicodeWidthStr;

use super::drawn_line::{self, Origin, styled};
use super::line_span::LineSpan;
use super::mark::Segment;
use super::planner::{Part, Planner};
use super::primitive::Primitive;
use super::shown_width;
use super::source::Source;
use super::style;
use super::wide_table::WideTable;

/// The glyphs a rule across the table is drawn with: its left end, where a pipe crosses it, its right end.
pub(crate) type Ends = [&'static str; 3];

/// The delimiter row's.
pub(crate) const DELIMITER: Ends = ["box.left", "box.cross", "box.right"];
/// The top border's.
pub(crate) const TOP: Ends = ["box.top-left", "box.top", "box.top-right"];
/// The bottom border's.
pub(crate) const BOTTOM: Ends = ["box.bottom-left", "box.bottom", "box.bottom-right"];

/// A row as written: whether it starts and ends with a pipe, and its cells.
struct Row {
    line: usize,
    leading: bool,
    trailing: bool,
    cells: Vec<Cell>,
}

/// A cell: the columns between its pipes (or the row's edge), and its width as shown, its values' hints counted.
struct Cell {
    from: usize,
    to: usize,
    width: usize,
}

/// Draws `table`.
pub(crate) fn draw(table: &Table, planner: &mut Planner) {
    let Some(at) = table.position else { return };
    let ((first, column), (last, _)) = (Source::place(at.start), Source::place(at.end));
    let lines = LineSpan::of(first, last);
    let delimiter = first + 1;
    let rows: Vec<Row> = (first..=last)
        .map(|line| row(planner, table, (line, column)))
        .collect();
    let widths = widths(&rows, delimiter, table.align.len());
    let part = |line: usize| Part {
        own: LineSpan::one(line),
        element: lines,
    };
    if planner.settings().table.options.borders {
        let header = &rows[0];
        let bottom = rows
            .last()
            .filter(|row| matches_header(row, header, widths.len()));
        let borders = [(Some(header), true, TOP), (bottom, false, BOTTOM)];
        for (row, above, ends) in borders {
            let Some(row) = row else { continue };
            let segments = border(
                planner,
                (row.line, column),
                &rule(planner, row, &widths, ends),
            );
            planner.line((row.line, above), segments, None, part(row.line));
        }
    }
    for row in &rows {
        if row.line == delimiter {
            draw_delimiter(planner, row, (column, &widths), part(row.line));
        } else {
            pad(planner, row, (&widths, &table.align), part(row.line));
            draw_pipes(planner, (row.line, column), part(row.line));
        }
    }
    planner.may_lay_out_table(WideTable {
        first,
        last,
        column,
        align: table.align.clone(),
        part: Part {
            own: lines,
            element: lines,
        },
    });
}

/// The border `rule` of the row on `line`, at `column` as the row is drawn: after the gutters inserted before the
/// table, and spaces for the text there (a quote's `>`, a list's indent).
fn border(planner: &Planner, (line, column): (usize, usize), rule: &str) -> Vec<Segment> {
    let row = planner.drawn_so_far(line);
    let (before, _) = drawn_line::split_at(&row, column);
    let mut chars = Vec::new();
    for &drawn in before {
        if drawn.origin == Origin::Insert {
            chars.push(drawn);
        } else {
            chars.extend(styled(" ", style::TABLE_BORDER));
        }
    }
    chars.extend(styled(rule, style::TABLE_BORDER));
    drawn_line::segments(&chars)
}

/// The row on `line`, from `column`: its pipes and its cells, each as wide as a client shows it.
fn row(planner: &Planner, table: &Table, (line, column): (usize, usize)) -> Row {
    let source = planner.source();
    let pipes = pipes(source, (line, column));
    let end = source.trimmed_len(line);
    let leading = pipes.first() == Some(&column);
    let trailing = pipes.last().is_some_and(|&at| at + 1 == end);
    let mut spans = Vec::new();
    if !leading {
        spans.push((column, pipes.first().copied().unwrap_or(end)));
    }
    spans.extend(pipes.windows(2).map(|pair| (pair[0] + 1, pair[1])));
    if !trailing && let Some(&at) = pipes.last() {
        spans.push((at + 1, end));
    }
    let concealed = concealed_cells(planner, table, line);
    let cells = spans
        .into_iter()
        .enumerate()
        .map(|(index, (from, to))| {
            let written = source.slice(line, from, to).width();
            let hidden = concealed.get(index).copied().unwrap_or(0);
            let values = planner.values().between(line, from, to);
            Cell {
                from,
                to,
                width: written.saturating_sub(hidden) + values,
            }
        })
        .collect();
    Row {
        line,
        leading,
        trailing,
        cells,
    }
}

/// For a client that conceals Markdown's markup in the document, what of each cell on `line` it doesn't show.
fn concealed_cells(planner: &Planner, table: &Table, line: usize) -> Vec<usize> {
    if !planner.conceals_markup() {
        return Vec::new();
    }
    let row = table.children.iter().find_map(|node| match node {
        Node::TableRow(row)
            if row
                .position
                .is_some_and(|at| Source::place(at.start).0 == line) =>
        {
            Some(row)
        }
        _ => None,
    });
    row.map(|row| {
        row.children
            .iter()
            .map(|cell| shown_width::concealed(cell.children(), planner.source()))
            .collect()
    })
    .unwrap_or_default()
}

/// Each column's width: its widest cell's, the delimiter row's left out.
fn widths(rows: &[Row], delimiter: usize, columns: usize) -> Vec<usize> {
    let mut widths = vec![0; columns];
    for row in rows.iter().filter(|row| row.line != delimiter) {
        for (width, cell) in widths.iter_mut().zip(&row.cells) {
            *width = (*width).max(cell.width);
        }
    }
    widths
}

/// Whether `row` is as wide as `header` once padded, so a border drawn on it lines up: the same pipes at its ends,
/// and a cell in every column.
fn matches_header(row: &Row, header: &Row, columns: usize) -> bool {
    row.leading == header.leading && row.trailing == header.trailing && row.cells.len() == columns
}

/// Pads each cell of `row` to its column's width with spaces, as its column is aligned: after its text, before it
/// (right), or both (centre); spaces never at a pipe, so the pipe's glyph follows them.
fn pad(
    planner: &mut Planner,
    row: &Row,
    (widths, align): (&[usize], &[Option<Align>]),
    part: Part,
) {
    for ((cell, &width), align) in row.cells.iter().zip(widths).zip(align) {
        let extra = width.saturating_sub(cell.width);
        if extra == 0 {
            continue;
        }
        let (text_from, text_to) = text_of(planner.source(), row.line, cell);
        let (before, after) = match align {
            Some(Align::Right) => (extra, 0),
            Some(Align::Center) => (extra / 2, extra - extra / 2),
            _ => (0, extra),
        };
        for (at, spaces) in [(text_from, before), (text_to, after)] {
            if spaces > 0 {
                let position = planner.source().position(row.line, at);
                planner.insert(position, " ".repeat(spaces), style::TEXT, part);
            }
        }
    }
}

/// Where `cell`'s text starts and ends, its spaces left out; an empty cell's at its start.
fn text_of(source: &Source, line: usize, cell: &Cell) -> (usize, usize) {
    let text = source.slice(line, cell.from, cell.to);
    let leading = text.chars().take_while(|c| matches!(c, ' ' | '\t')).count();
    if leading == text.chars().count() {
        return (cell.from, cell.from);
    }
    let trailing = text
        .chars()
        .rev()
        .take_while(|c| matches!(c, ' ' | '\t'))
        .count();
    (cell.from + leading, cell.to - trailing)
}

/// The columns of the pipes of `line` from `column` on, an escaped one (`\|`) left out.
pub(crate) fn pipes(source: &Source, (line, column): (usize, usize)) -> Vec<usize> {
    let mut found = Vec::new();
    let mut escaped = false;
    for (at, c) in source.line(line).chars().enumerate().skip(column) {
        if c == '|' && !escaped {
            found.push(at);
        }
        escaped = c == '\\' && !escaped;
    }
    found
}

/// Draws each pipe of a row.
fn draw_pipes(planner: &mut Planner, (line, column): (usize, usize), part: Part) {
    let glyph = planner.glyph("box.vertical");
    for pipe in pipes(planner.source(), (line, column)) {
        let range = planner.source().range(line, pipe, pipe + 1);
        if planner.has(Primitive::Replace) {
            planner.replace(range, glyph.clone(), style::TABLE_BORDER, part);
        } else {
            planner.style(range, style::TABLE_BORDER, false);
        }
    }
}

/// Draws the delimiter row, at the columns' `widths`.
fn draw_delimiter(
    planner: &mut Planner,
    row: &Row,
    (column, widths): (usize, &[usize]),
    part: Part,
) {
    let source = planner.source();
    let range = source.range(row.line, column, source.trimmed_len(row.line));
    if planner.has(Primitive::Replace) {
        let rule = rule(planner, row, widths, DELIMITER);
        planner.replace(range, rule, style::TABLE_BORDER, part);
    } else {
        planner.style(range, style::TABLE_BORDER, false);
    }
}

/// A rule across a row shaped as `row` at the columns' `widths`: an end where it has a pipe, a crossing between two
/// columns, the horizontal glyph across each.
fn rule(planner: &Planner, row: &Row, widths: &[usize], [left, cross, right]: Ends) -> String {
    let horizontal = planner.glyph("box.horizontal");
    let spans: Vec<String> = widths
        .iter()
        .map(|&width| horizontal.repeat(width))
        .collect();
    let mut text = String::new();
    if row.leading {
        text.push_str(&planner.glyph(left));
    }
    text.push_str(&spans.join(&planner.glyph(cross)));
    if row.trailing {
        text.push_str(&planner.glyph(right));
    }
    text
}
