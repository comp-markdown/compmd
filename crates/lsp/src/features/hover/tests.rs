use lsp_types::{HoverContents, Range};

use super::*;
use crate::features::testing::{caret, processed};

mod components;
mod expressions;

/// The hover's text at the caret `|` of `marked`, and its range; `None` where there is none.
fn hovered(marked: &str) -> Option<(String, Range)> {
    let (text, at) = caret(marked);
    let hint = processed(&text).hint_at(at)?;
    let found = hover(&hint, &text, Encoding::Utf16)?;
    let HoverContents::Markup(markup) = found.contents else {
        panic!("Markdown");
    };
    Some((markup.value, found.range.expect("a range")))
}

/// The hover's text at the caret of `marked`.
fn text_at(marked: &str) -> String {
    hovered(marked).map(|(text, _)| text).unwrap_or_default()
}

#[test]
fn prose_has_no_hover() {
    assert_eq!(hovered("Just te|xt.\n"), None);
}

#[test]
fn a_hint_with_neither_a_subject_nor_a_diagnostic_has_no_hover() {
    let hint = PositionalHint {
        range: compmd::diagnostic::Range {
            start: compmd::diagnostic::Location::new(1, 1),
            end: None,
        },
        subject: None,
        completions: Vec::new(),
        diagnostics: Vec::new(),
    };
    assert_eq!(hover(&hint, "Text.\n", Encoding::Utf16), None);
}
