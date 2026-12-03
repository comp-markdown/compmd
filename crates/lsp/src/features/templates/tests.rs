use lsp_types::{CompletionItemKind, CompletionTextEdit, InsertTextFormat};

use super::*;
use crate::features::testing::{asking, processed};

/// The templates at the caret `§` of `marked`, otherwise an ASCII text: `|` is an enum's in a signature.
fn offered(marked: &str) -> Vec<CompletionItem> {
    let (before, after) = marked.split_once('§').expect("a caret");
    let text = format!("{before}{after}");
    let line = u32::try_from(before.matches('\n').count()).expect("a line");
    let character =
        u32::try_from(before.len() - before.rfind('\n').map_or(0, |newline| newline + 1))
            .expect("a column");
    let processor = processed(&text);
    asking(&text, &processor, &[], |asked| {
        templates(Position { line, character }, asked)
    })
}

/// The snippet the template `label` inserts at the caret of `marked`, and the columns it replaces.
fn inserted(marked: &str, label: &str) -> (String, u32, u32) {
    let items = offered(marked);
    let labels: Vec<&str> = items.iter().map(|item| item.label.as_str()).collect();
    let item = items
        .iter()
        .find(|item| item.label == label)
        .cloned()
        .unwrap_or_else(|| panic!("`{label}` at {marked:?}, in {labels:?}"));
    assert_eq!(item.kind, Some(CompletionItemKind::SNIPPET));
    assert_eq!(item.insert_text_format, Some(InsertTextFormat::SNIPPET));
    let Some(CompletionTextEdit::Edit(edit)) = item.text_edit else {
        panic!("an edit");
    };
    (
        edit.new_text,
        edit.range.start.character,
        edit.range.end.character,
    )
}

const CARD: &str = "```compmd component=card\nparams:\n  title: string\n  tone: info | warn\n  wide: boolean = false\nslots: [default, footer]\n---\n{{md.slot}}\n```\n\n";

const BADGE: &str = "```compmd component=badge\nparams:\n  count: number\n---\n{{count}}\n```\n\n";

#[test]
fn a_container_with_its_required_params_as_stops_and_the_others_in_a_choice() {
    let (text, start, end) = inserted(&format!("{CARD}ca§\n"), "::: card");
    assert_eq!(
        text,
        "::: card {title=\"${1:title}\" tone=${2|info,warn|} ${3|,wide=|}}\n${4}\n\n:: #footer\n::: /card$0"
    );
    assert_eq!((start, end), (0, 2));
}

#[test]
fn a_leaf_and_an_inline_use_of_a_component_without_a_body() {
    assert_eq!(
        inserted(&format!("{BADGE}§\n"), ":: badge").0,
        ":: badge[${1}] {count=${2:0}}$0"
    );
    assert_eq!(
        inserted(&format!("{BADGE}§\n"), ":badge[]").0,
        ":badge[${1}]{count=${2:0}}$0"
    );
}

#[test]
fn the_built_ins_and_the_constructs_every_document_has() {
    let labels: Vec<String> = offered("::§\n")
        .into_iter()
        .map(|item| item.label)
        .collect();
    for wanted in [
        "::: box",
        "::: each",
        "::: if",
        "::: row",
        "```compmd component=",
        "```compmd component= signature",
    ] {
        assert!(
            labels.iter().any(|label| label == wanted),
            "{wanted} in {labels:?}"
        );
    }
    let (each, ..) = inserted("§\n", "::: each");
    assert!(each.starts_with("::: each {"), "{each}");
}

#[test]
fn a_slot_of_the_container_the_line_is_in() {
    let (text, ..) = inserted(
        &format!("{CARD}::: card {{title=\"A\" tone=info}}\nText.\n\n§\n::: /card\n"),
        ":: #footer",
    );
    assert_eq!(text, ":: #footer\n$0");
    let outside: Vec<String> = offered(&format!("{CARD}§\n"))
        .into_iter()
        .map(|item| item.label)
        .collect();
    assert!(
        !outside.iter().any(|label| label == ":: #footer"),
        "{outside:?}"
    );
}

#[test]
fn none_after_text_or_deep_indentation() {
    for marked in ["Some text and §\n", "::: box {§}\n", "    §\n"] {
        assert_eq!(offered(marked), [], "{marked:?}");
    }
}
