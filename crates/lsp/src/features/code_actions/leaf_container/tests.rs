use lsp_types::CodeAction;

use super::super::code_actions;
use super::super::tests::{applied, caret_at};
use crate::features::testing::{asking, processed};

/// A card with a default slot, and a badge whose signature declares no slot.
const DEFINITIONS: &str = "```compmd component=card\nparams:\n  title: string = \"\"\nslots: [default, footer]\n---\n{{md.slot}}\n```\n\n```compmd component=badge\n---\n{{md.fallback}}\n```\n\n";

/// The action titled `title` on line `line` of `DEFINITIONS` and then `text`, if offered.
fn action(text: &str, line: u32, title: &str) -> Option<(String, CodeAction)> {
    let text = format!("{DEFINITIONS}{text}");
    let line = line + u32::try_from(DEFINITIONS.matches('\n').count()).expect("lines");
    let processor = processed(&text);
    asking(&text, &processor, &[], |asked| {
        code_actions(caret_at(line, 0), None, asked)
    })
    .into_iter()
    .find(|action| action.title == title)
    .map(|action| (text, action))
}

/// `text` (after `DEFINITIONS`) with `title` applied on line `line`, without `DEFINITIONS`, and whether the result
/// processes with no more diagnostics than before.
fn rewritten(text: &str, line: u32, title: &str) -> String {
    let (whole, action) = action(text, line, title)
        .unwrap_or_else(|| panic!("{title} offered at {line} of {text:?}"));
    let after = applied(&whole, &action);
    let before = processed(&whole).diagnostics().len();
    assert!(
        processed(&after).diagnostics().len() <= before,
        "no new diagnostic: {:?}",
        processed(&after).diagnostics()
    );
    after
        .strip_prefix(DEFINITIONS)
        .expect("the definitions")
        .to_owned()
}

#[test]
fn a_leaf_becomes_a_container_its_fallback_the_body() {
    assert_eq!(
        rewritten(
            ":: card[Some text] {title=\"A\"}\n",
            0,
            "Turn into a container"
        ),
        "::: card {title=\"A\"}\nSome text\n::: /card\n"
    );
}

#[test]
fn brackets_in_a_fallback_and_a_leaf_without_one() {
    assert_eq!(
        rewritten(
            ":: card[See [the tides](t.md) \\] now]\n",
            0,
            "Turn into a container"
        ),
        "::: card\nSee [the tides](t.md) \\] now\n::: /card\n"
    );
    assert_eq!(
        rewritten(":: card {title=\"A\"}\n", 0, "Turn into a container"),
        "::: card {title=\"A\"}\n::: /card\n"
    );
    assert_eq!(
        rewritten(
            "::: card\nAn escaped \\[ bracket.\n::: /card\n",
            0,
            "Turn into a leaf"
        ),
        ":: card[An escaped \\[ bracket.]\n"
    );
}

#[test]
fn a_bracket_is_read_to_the_one_that_closes_it() {
    assert_eq!(
        super::bracketed(":: card[a [b] c] {x=1}", 7),
        Some(("a [b] c".to_owned(), 16))
    );
    assert_eq!(super::bracketed(":: card[never closed", 7), None);
}

#[test]
fn a_leafs_continuation_lines_stay_with_its_opener() {
    assert_eq!(
        rewritten(
            ":: card[Text]\n::: + title=\"A\"\n\nAfter.\n",
            1,
            "Turn into a container"
        ),
        "::: card\n::: + title=\"A\"\nText\n::: /card\n\nAfter.\n"
    );
}

#[test]
fn a_container_of_one_paragraph_becomes_a_leaf() {
    assert_eq!(
        rewritten(
            "::: card {title=\"A\"}\nSome [linked](x.md)\ntext.\n::: /card\n",
            3,
            "Turn into a leaf"
        ),
        ":: card[Some [linked](x.md) text.] {title=\"A\"}\n"
    );
}

#[test]
fn and_back_in_a_list_item() {
    let leaf = "- Item\n\n  :: card[Text]\n";
    let container = rewritten(leaf, 2, "Turn into a container");
    assert_eq!(container, "- Item\n\n  ::: card\n  Text\n  ::: /card\n");
    assert_eq!(rewritten(&container, 2, "Turn into a leaf"), leaf);
}

#[test]
fn not_offered_where_content_would_be_lost_or_a_body_isnt_taken() {
    for (text, line, title) in [
        ("::: card\nOne.\n\nTwo.\n::: /card\n", 0, "Turn into a leaf"),
        (
            "::: card\nText.\n\n:: #footer\nFoot.\n::: /card\n",
            0,
            "Turn into a leaf",
        ),
        ("::: card\nA ] bracket.\n::: /card\n", 0, "Turn into a leaf"),
        (":: badge[New]\n", 0, "Turn into a container"),
        ("Just text.\n", 0, "Turn into a container"),
    ] {
        assert!(
            action(text, line, title).is_none(),
            "{title} at {line} of {text:?}"
        );
    }
}
