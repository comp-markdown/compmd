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
fn a_container_with_its_required_params_as_stops() {
    let (text, start, end) = inserted(&format!("{CARD}ca§\n"), "::: card");
    assert_eq!(
        text,
        "::: card {title=\"${1:title}\" tone=${2|info,warn|}}\n${3}\n\n:: #footer\n::: /card$0"
    );
    assert_eq!((start, end), (0, 2));
}

#[test]
fn an_object_s_braces_escaped_in_its_placeholder() {
    let chart = "```compmd component=chart\nparams:\n  data: object\n---\nA chart.\n```\n\n";
    assert_eq!(
        inserted(&format!("{chart}§\n"), ":: chart").0,
        ":: chart[${1}] {data=(${2:{\\}})}$0"
    );
}

#[test]
fn json_reads_the_documents_data_and_a_space_is_a_choice_of_sizes() {
    let chart =
        "```compmd component=chart\nparams:\n  rows: json\n  gap: space\n---\nA chart.\n```\n\n";
    assert_eq!(
        inserted(&format!("{chart}§\n"), ":: chart").0,
        ":: chart[${1}] {rows=(${2:md.data.rows}) gap=${3|m,s,l,none|}}$0"
    );
}

#[test]
fn a_choice_s_options_escaped() {
    assert_eq!(snippet::option("a|b,c\\d"), "a\\|b\\,c\\\\d");
}

/// VS Code takes a choice with an empty option (`${1|,a|}`) as literal text.
#[test]
fn no_choice_with_an_empty_option() {
    for item in offered(&format!("{CARD}{BADGE}::§\n")) {
        let Some(CompletionTextEdit::Edit(edit)) = item.text_edit else {
            panic!("an edit");
        };
        for empty in ["|,", ",,", ",|}"] {
            assert!(!edit.new_text.contains(empty), "{}", edit.new_text);
        }
    }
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
    let after: Vec<String> = offered(&format!(
        "{CARD}::: card {{title=\"A\" tone=info}}\nText.\n::: /card\n\n§\n"
    ))
    .into_iter()
    .map(|item| item.label)
    .collect();
    assert!(
        !after.iter().any(|label| label == ":: #footer"),
        "after its closer: {after:?}"
    );
}

#[test]
fn none_before_the_document_is_processed() {
    let text = "::\n";
    let processor = processed(text);
    let none = asking(text, &processor, &[], |asked| {
        let unprocessed = RequestContext {
            processor: None,
            ..*asked
        };
        templates(
            Position {
                line: 0,
                character: 2,
            },
            &unprocessed,
        )
    });
    assert_eq!(none, []);
}

#[test]
fn none_after_text_or_deep_indentation() {
    for marked in ["Some text and §\n", "::: box {§}\n", "    §\n"] {
        assert_eq!(offered(marked), [], "{marked:?}");
    }
}
