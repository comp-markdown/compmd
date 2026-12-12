//! An edit in each kind of place a document has parses as the whole new text does.

use super::*;

/// A document with each kind of place an edit lands in: frontmatter, a code renderer's definition, plain text, a
/// box, and a block the renderer renders.
const DOCUMENT: &str = "---\ntitle: Harbour notes\n---\n\n```compmd component=shout\nrenders: shout\n---\n**{{code}}**\n```\n\nThe ferry leaves at nine.\n\n::: box {padding=m}\nBring a coat.\n::: /box\n\n```shout\nall aboard\n```\n";

/// After a byte order mark, an edit counts from the text after it and keeps it.
#[test]
fn an_edit_after_a_byte_order_mark_keeps_it() {
    let options = ParseOptions::default();
    let text = format!("\u{feff}{DOCUMENT}");
    let start = DOCUMENT.find("The ferry").expect("the place") + "The ferry".len();
    let edit = TextEdit {
        start,
        end: start,
        text: " always".into(),
    };
    let (new_text, incremental, _) =
        reparsed(parse_document(&text, &options), &text, &edit, &options);
    assert!(new_text.starts_with("\u{feff}---"));
    assert!(new_text.contains("The ferry always leaves"));
    assert_eq!(incremental.root, parse_document(&new_text, &options).root);
}

/// An edit parses as the whole new text does, wherever it is: the tree, the diagnostics and the units; and what it
/// says changed did.
#[test]
fn an_edit_parses_as_the_whole_new_text_does_wherever_it_is() {
    let options = ParseOptions::default();
    for (place, after, typed, spliced) in [
        ("the frontmatter", "title: Harbour", "side", false),
        ("plain text", "The ferry", " always", true),
        ("a box's params", "padding=m", " gap=s", true),
        ("a box's body", "Bring a", " warm", true),
        ("a code renderer's block", "all", " hands", true),
    ] {
        let start = DOCUMENT.find(after).expect("the place") + after.len();
        let edit = TextEdit {
            start,
            end: start,
            text: typed.into(),
        };
        let parsed = parse_document(DOCUMENT, &options);
        let (new_text, incremental, change) = reparsed(parsed.clone(), DOCUMENT, &edit, &options);
        let whole = parse_document(&new_text, &options);
        let context = || {
            format!(
                "{place}: the new text {new_text:?}\n{}",
                explain(&parsed, DOCUMENT, &edit, &options)
            )
        };
        assert!(incremental.root == whole.root, "the tree: {}", context());
        assert!(
            incremental.diagnostics == whole.diagnostics,
            "the diagnostics {:#?} and {:#?}: {}",
            incremental.diagnostics,
            whole.diagnostics,
            context()
        );
        assert!(
            incremental.units == whole.units,
            "the units {:#?} and {:#?}: {}",
            incremental.units,
            whole.units,
            context()
        );
        assert_eq!(
            matches!(change, Change::Blocks(_)),
            spliced,
            "{place}: {change:?}"
        );
        if let Some(wrong) = wrong_blocks(&parsed, &incremental, &change) {
            panic!("{wrong}: {}", context());
        }
    }
}
