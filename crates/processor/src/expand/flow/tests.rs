//! `if`, `value` and `each` expanded: their fallbacks, their slots and their joins.

use crate::expand;
use crate::testing::{codes_at, expanded, expanded_beside};
use serde_json::Value;

/// The expanded tree's top-level nodes, and the codes and places of the diagnostics.
fn nodes_and_codes(text: &str) -> (Vec<Value>, Vec<String>) {
    let processor = expanded(text, &expand::Options::default());
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    let nodes = tree["children"].as_array().cloned().unwrap_or_default();
    (nodes, codes_at(&processor))
}

/// The text a reader reads in `nodes`, each node's on its own line.
fn read(nodes: &[Value]) -> Vec<String> {
    fn text(node: &Value) -> String {
        match node["value"].as_str() {
            Some(value) => value.to_string(),
            None => node["children"]
                .as_array()
                .map(|children| children.iter().map(text).collect())
                .unwrap_or_default(),
        }
    }
    nodes.iter().map(text).collect()
}

/// Frontmatter with a title, two ports, no crossings and a missing note.
const DOC: &str =
    "---\ntitle: Harbour notes\nports: [Oslo, Bergen]\ncrossings: []\nnote: null\n---\n\n";

#[test]
fn an_if_whose_when_isnt_a_boolean_renders_both_slots_as_its_fallback() {
    let text =
        format!("{DOC}::: if {{when=(md.doc.note)}}\nA note.\n:: #else\nNo note.\n::: /if\n");
    let (nodes, codes) = nodes_and_codes(&text);
    assert_eq!(codes, ["F024 8:15"], "`null` isn't a boolean");
    assert_eq!(read(&nodes), ["A note.", "No note."]);
}

#[test]
fn a_value_on_its_own_line_is_a_paragraph() {
    let text = format!("{DOC}:: value[Untitled] {{of=(md.doc.title)}}\n");
    let (nodes, codes) = nodes_and_codes(&text);
    assert_eq!(codes, Vec::<String>::new());
    assert_eq!(nodes[0]["type"], "paragraph");
    assert_eq!(read(&nodes), ["Harbour notes"]);
}

#[test]
fn an_each_over_no_items_renders_its_empty_slot() {
    let text = format!(
        "{DOC}::: each {{in=(md.doc.crossings) as=c}}\n{{{{c}}}}\n:: #empty\nNo crossings.\n::: /each\n"
    );
    let (nodes, codes) = nodes_and_codes(&text);
    assert_eq!(codes, Vec::<String>::new());
    assert_eq!(read(&nodes), ["No crossings."]);
}

#[test]
fn an_each_over_something_else_than_a_list_is_f024_and_its_template_once() {
    let text = format!("{DOC}::: each {{in=(md.doc.title) as=t}}\nA port.\n::: /each\n");
    let (nodes, codes) = nodes_and_codes(&text);
    assert_eq!(codes, ["F024 8:15"]);
    assert_eq!(read(&nodes), ["A port."]);
}

#[test]
fn an_each_without_a_name_for_its_items_renders_its_template_once() {
    let text = format!("{DOC}::: each {{in=(md.doc.ports)}}\nA port.\n::: /each\n");
    let (nodes, codes) = nodes_and_codes(&text);
    assert_eq!(codes, ["F010 8:1"]);
    assert_eq!(read(&nodes), ["A port."]);
}

#[test]
fn an_each_over_what_turns_out_not_a_list_is_f024_at_expanding() {
    let text = format!(
        "{DOC}::: each {{in=(dyn(md.doc.title)) as=t}}\nA port.\n::: /each\n\n::: if {{when=(dyn(md.doc.title))}}\nA title.\n::: /if\n\n:: value[none] {{of=(dyn(md.doc.ports))}}\n"
    );
    let (nodes, codes) = nodes_and_codes(&text);
    assert_eq!(codes, ["F024 8:15", "F024 12:15", "F024 16:21"]);
    assert_eq!(read(&nodes), ["A port.", "A title.", "none"]);
}

#[test]
fn data_of_a_type_validation_cant_know_is_checked_at_expanding() {
    let text = "---\nmd:\n  data:\n    - from: ./harbour.json\n      as: harbour\n---\n\n::: each {in=(md.data.harbour.title) as=t}\nA port.\n::: /each\n\n::: each {in=(md.data.harbour.closed) as=c}\n{{c}}\n:: #empty\nNothing closed.\n::: /each\n\n::: if {when=(md.data.harbour.title)}\nA title.\n::: /if\n\n:: value[none] {of=(md.data.harbour.?pier)}\n\n:: value[The berths] {of=(md.data.harbour.berths)}\n\n::: if {when=(md.data.harbour.closed)}\nClosed.\n:: #else\nOpen.\n::: /if\n";
    let files = [(
        "harbour.json",
        r#"{"title": "Harbour notes", "closed": null, "berths": [1, 2]}"#,
    )];
    let processor = expanded_beside(text, &files, &expand::Options::default());
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    let nodes = tree["children"].as_array().cloned().unwrap_or_default();
    assert_eq!(
        codes_at(&processor),
        ["F024 8:14", "F024 18:14", "F024 24:26", "F024 26:14"],
        "at each value: `in` a text, `when` a text, `of` a list, `when` a `null`"
    );
    assert_eq!(
        read(&nodes),
        [
            "A port.",
            "Nothing closed.",
            "A title.",
            "",
            "The berths",
            "Closed.",
            "Open."
        ]
    );
}

#[test]
fn an_if_over_data_that_failed_to_load_is_f024_and_both_slots() {
    let text = "---\nmd:\n  data:\n    - from: ./harbour.json\n      as: harbour\n---\n\n::: if {when=(md.data.harbour.closed)}\nClosed.\n:: #else\nOpen.\n::: /if\n\n::: if {when=(md.data.harbour)}\nAll.\n::: /if\n";
    let processor = expanded_beside(text, &[], &expand::Options::default());
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    let nodes = tree["children"].as_array().cloned().unwrap_or_default();
    assert_eq!(
        codes_at(&processor),
        ["F026 4:13", "F024 8:31", "F024 14:14"],
        "a field of `null` can't be read, and `null` isn't a boolean"
    );
    assert_eq!(read(&nodes), ["Closed.", "Open.", "All."]);
}

#[test]
fn a_list_join_of_empty_iterations_is_nothing_and_an_inline_one_lacks_its_paragraphs() {
    let text = format!(
        "{DOC}::: each {{in=(md.doc.ports) as=p join=list}}\n::: /each\n\n::: each {{in=(md.doc.ports) as=p join=inline}}\n::: /each\n"
    );
    let (nodes, codes) = nodes_and_codes(&text);
    assert_eq!(codes, ["F025 11:1"]);
    assert_eq!(nodes, Vec::<Value>::new());
}

#[test]
fn an_inline_join_of_no_items_without_an_empty_slot_is_nothing() {
    let text =
        format!("{DOC}::: each {{in=(md.doc.crossings) as=c join=inline}}\n{{{{c}}}}\n::: /each\n");
    let (nodes, codes) = nodes_and_codes(&text);
    assert_eq!(codes, Vec::<String>::new());
    assert_eq!(nodes, Vec::<Value>::new());
}

#[test]
fn a_list_join_is_spread_when_an_item_is() {
    let text = format!(
        "{DOC}::: each {{in=(md.doc.ports) as=p join=list}}\n- {{{{p}}}}\n\n  A port.\n::: /each\n"
    );
    let (nodes, codes) = nodes_and_codes(&text);
    assert_eq!(codes, Vec::<String>::new());
    assert_eq!(nodes[0]["spread"], true);
    assert_eq!(nodes[0]["children"].as_array().map(Vec::len), Some(2));
}

#[test]
fn an_inline_join_needs_one_paragraph_in_each_iteration() {
    let text =
        format!("{DOC}::: each {{in=(md.doc.ports) as=p join=inline}}\n# {{{{p}}}}\n::: /each\n");
    let (nodes, codes) = nodes_and_codes(&text);
    assert_eq!(codes, ["F025 8:1"]);
    assert_eq!(read(&nodes), ["Oslo", "Bergen"]);
}
