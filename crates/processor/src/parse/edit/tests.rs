//! Incremental parsing, one file for each capability, with what they share: an edit parsed again, and why one is
//! wrong.

mod changes;
mod explanation;
mod places;

use super::*;
use std::fmt::Write;

/// The units of `parsed`, each with its text from `text`.
fn units_of(parsed: &ParseResult, text: &str) -> String {
    let chars: Vec<char> = text.chars().collect();
    let mut written = String::new();
    for (index, unit) in parsed.units.iter().enumerate() {
        let _ = writeln!(
            written,
            "  {index}: {}..{} {:?}, {} blocks, {} diagnostics",
            unit.start.offset,
            unit.end.offset,
            chars[unit.start.offset..unit.end.offset]
                .iter()
                .collect::<String>(),
            unit.nodes,
            unit.diagnostics
        );
    }
    written
}

/// `text` after `edit`, parsed again from `previous`, the parse of `text`.
fn reparsed(
    previous: ParseResult,
    text: &str,
    edit: &TextEdit,
    options: &ParseOptions,
) -> (String, ParseResult, Change) {
    let mut lines = LineIndex::new(text);
    let reparsed = reparse(previous, text, &mut lines, edit, options);
    assert_eq!(lines, LineIndex::new(&reparsed.0), "the line starts");
    reparsed
}

/// How `edit` of `text`, parsed as `previous`, parses incrementally: the units before, each slice it tried and
/// what came of it, and the units a parse of the whole new text gives.
fn explain(previous: &ParseResult, text: &str, edit: &TextEdit, options: &ParseOptions) -> String {
    let lines = LineIndex::new(text);
    let (new_text, bom, applied) = apply_edit(text, &lines, edit);
    let mut tried = Vec::new();
    let outcome = Slicer {
        previous,
        old: &text[bom..],
        new: &new_text[bom..],
        lines: &lines,
        edit: applied,
    }
    .parse(Some(&mut tried));
    let mut slices = String::new();
    for tried in &tried {
        let _ = writeln!(
            slices,
            "  units {}..={}: {}",
            tried.first, tried.last, tried.outcome
        );
    }
    format!(
        "the units before:\n{}the slices tried:\n{slices}{}\nthe units of the whole new text:\n{}",
        units_of(previous, text),
        if outcome.is_none() {
            "  parsed the whole text\n"
        } else {
            ""
        },
        units_of(&parse_document(&new_text, options), &new_text),
    )
}

/// Why `change`, from `previous` to `parsed`, is wrong: a block outside its changed blocks isn't as it was, or
/// moved.
fn wrong_blocks(previous: &ParseResult, parsed: &ParseResult, change: &Change) -> Option<String> {
    let Change::Blocks(spliced) = change else {
        return None;
    };
    let (old, new) = (&previous.root.children, &parsed.root.children);
    if old.len() - spliced.blocks.len() != new.len() - spliced.inserted {
        return Some(format!("{spliced:?} doesn't count the blocks"));
    }
    if old[..spliced.blocks.start] != new[..spliced.blocks.start] {
        return Some(format!("a block before {spliced:?} changed"));
    }
    let after = &old[spliced.blocks.end..];
    if after.iter().any(|block| {
        !block
            .position()
            .is_some_and(|at| spliced.moved.moves(at.start))
    }) {
        return Some(format!(
            "a block after {spliced:?} isn't after where it moves"
        ));
    }
    let mut moved = after.to_vec();
    moved.shift(spliced.moved.by);
    (moved[..] != new[spliced.blocks.start + spliced.inserted..])
        .then(|| format!("a block after {spliced:?} didn't move"))
}
