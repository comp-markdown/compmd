//! The explanation a failing test gives: the units, and the slices the edit tried.

use super::*;

#[test]
fn an_explanation_gives_the_units_and_the_slices_tried() {
    let options = ParseOptions::default();
    let text = "One.\n\nTwo.\n\n```\nThree.\n```\n\nFour.\n";
    let parsed = parse_document(text, &options);
    let typed = |start, text: &str| TextEdit {
        start,
        end: start,
        text: text.into(),
    };
    let explained = explain(&parsed, text, &typed(7, "!"), &options);
    assert!(
        explained.contains("  1: 6..10 \"Two.\", 1 blocks, 0 diagnostics\n"),
        "{explained}"
    );
    assert!(explained.contains("  units 0..=2: done\n"), "{explained}");
    let opened = explain(&parsed, text, &typed(6, "```\n"), &options);
    assert!(opened.contains("  units 0..=2: grow\n"), "{opened}");
    let defined = explain(&parsed, text, &typed(6, "[x]: /y\n\n"), &options);
    assert!(defined.contains("  units 0..=2: whole\n"), "{defined}");
    assert!(defined.contains("  parsed the whole text\n"), "{defined}");
}
