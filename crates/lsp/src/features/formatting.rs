//! Formatting (`textDocument/formatting` and `rangeFormatting`), by [the formatter's rules]: CompMD's lines in their
//! canonical form (`component_lines`), a blank line between a block component line and Markdown text (rule 4), and the
//! tables aligned ([a document drawn in the editor], decision 7). Markdown's own text and whitespace stay as written.
//! Each changed line is one edit, so an editor keeps its cursor and undo history; a range formats the lines it meets.
//!
//! [the formatter's rules]: https://github.com/comp-markdown/compmd/blob/main/docs/formatting.md
//! [a document drawn in the editor]: https://github.com/comp-markdown/compmd/blob/main/docs/editor-rendering.md

mod component_lines;

use std::collections::BTreeSet;
use std::ops::RangeInclusive;

use compmd::diagnostic::Code;
use compmd::tree::Node;
use lsp_types::{Position, Range, TextEdit};

use self::component_lines::RewrittenLines;
use super::RequestContext;
use super::tables::alignment_edits;

/// The edits that format the document `asked` is about: all of it, or the lines of `range`.
pub(crate) fn formatting(range: Option<Range>, asked: &RequestContext) -> Vec<TextEdit> {
    let lines = range.map(|range| range.start.line as usize..=range.end.line as usize);
    let mut edits = alignment_edits(asked, lines.as_ref());
    if let Some(processor) = asked.processor
        && !processor.is_plain_markdown()
    {
        edits.extend(compmd_edits(processor, asked, lines.as_ref()));
    }
    edits
}

/// The edits of CompMD's lines and their blank lines, on the lines (from 0) of `within`, or all of them.
fn compmd_edits(
    processor: &compmd::Processor<compmd::processor::Expanded>,
    asked: &RequestContext,
    within: Option<&RangeInclusive<usize>>,
) -> Vec<TextEdit> {
    let text = asked.text;
    let lines: Vec<&str> = text.split('\n').collect();
    let nodes = &processor.tree().children;
    let rewritten = RewrittenLines::of(nodes, text);
    let in_range = |line: usize| within.is_none_or(|within| within.contains(&(line - 1)));
    // Rule 4: before an opener or a leaf right after a paragraph line (W108), and after a closer a paragraph follows.
    let blank_before: BTreeSet<usize> = processor
        .diagnostics()
        .iter()
        .filter(|diagnostic| diagnostic.code == Code::W108 && diagnostic.file.is_none())
        .map(|diagnostic| diagnostic.range.start.line)
        .collect();
    let blank_after = closers_before_text(nodes, &lines);
    let position = |line: usize, character: usize| {
        Position::new(
            u32::try_from(line).unwrap_or(u32::MAX),
            u32::try_from(character).unwrap_or(u32::MAX),
        )
    };
    let mut edits = Vec::new();
    let changed: BTreeSet<usize> = rewritten
        .lines_written
        .keys()
        .copied()
        .chain(blank_before.iter().copied())
        .collect();
    for line in changed.into_iter().filter(|line| in_range(*line)) {
        let old = lines.get(line - 1).copied().unwrap_or_default();
        let blank = if blank_before.contains(&line) {
            "\n"
        } else {
            ""
        };
        let written = rewritten
            .lines_written
            .get(&line)
            .map(String::as_str)
            .filter(|written| only_spacing(old, written))
            .unwrap_or(old);
        if old == written && blank.is_empty() {
            continue;
        }
        edits.push(TextEdit {
            range: Range::new(
                position(line - 1, 0),
                Position::new(position(line - 1, 0).line, asked.encoding.units(old)),
            ),
            new_text: format!("{blank}{written}"),
        });
    }
    for &line in blank_after.iter().filter(|line| in_range(**line)) {
        edits.push(TextEdit {
            range: Range::new(position(line, 0), position(line, 0)),
            new_text: "\n".to_owned(),
        });
    }
    for ((start, end), written) in &rewritten.spans_written {
        let old: String = text.chars().skip(*start).take(end - start).collect();
        let (from, to) = (place(text, *start), place(text, *end));
        if old != *written && only_spacing(&old, written) && in_range(from.0) {
            edits.push(TextEdit {
                range: Range::new(
                    asked.encoding.position(text, from.0, from.1),
                    asked.encoding.position(text, to.0, to.1),
                ),
                new_text: written.clone(),
            });
        }
    }
    edits
}

/// Whether `written` differs from `old` only in spaces and tabs: the formatter's promise (rule 6), checked on each
/// line it writes, so a line the tree doesn't hold whole (a duplicate param, F017) is left as written.
fn only_spacing(old: &str, written: &str) -> bool {
    let visible = |text: &str| {
        text.chars()
            .filter(|c| !matches!(c, ' ' | '\t'))
            .collect::<String>()
    };
    visible(old) == visible(written)
}

/// The line and column (from 1, in code points) of the code point `offset` of `text`.
fn place(text: &str, offset: usize) -> (usize, usize) {
    let before: Vec<char> = text.chars().take(offset).collect();
    let line_start = before
        .iter()
        .rposition(|c| *c == '\n')
        .map_or(0, |newline| newline + 1);
    (
        before.iter().filter(|c| **c == '\n').count() + 1,
        offset - line_start + 1,
    )
}

/// The closers' lines (from 1) that a paragraph's first line follows directly.
fn closers_before_text(nodes: &[Node], lines: &[&str]) -> BTreeSet<usize> {
    let mut paragraphs = BTreeSet::new();
    let mut closers = BTreeSet::new();
    collect_paragraph_and_closer_lines(nodes, &mut paragraphs, &mut closers);
    closers
        .into_iter()
        .filter(|line| {
            paragraphs.contains(&(line + 1))
                && lines.get(*line).is_some_and(|next| !next.trim().is_empty())
        })
        .collect()
}

/// The lines (from 1) paragraphs start on, and closers are on, in `nodes`.
fn collect_paragraph_and_closer_lines(
    nodes: &[Node],
    paragraphs: &mut BTreeSet<usize>,
    closers: &mut BTreeSet<usize>,
) {
    for node in nodes {
        match node {
            Node::Paragraph(_) => {
                paragraphs.extend(node.position().map(|at| at.start.line));
            }
            Node::ComponentContainer(container) => {
                closers.extend(container.close_position.map(|at| at.start.line));
                collect_paragraph_and_closer_lines(&container.children, paragraphs, closers);
                for slot in &container.slots {
                    collect_paragraph_and_closer_lines(&slot.children, paragraphs, closers);
                }
            }
            other => collect_paragraph_and_closer_lines(other.children(), paragraphs, closers),
        }
    }
}

#[cfg(test)]
mod tests;
