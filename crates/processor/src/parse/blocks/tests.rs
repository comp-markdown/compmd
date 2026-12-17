use super::*;
use crate::nesting::NESTING;
use crate::testing;
use crate::validate::testing::codes_at;
use serde_json::Value;

/// The parsed tree's top-level nodes as JSON, and the parse's diagnostics as codes and places.
fn parsed(text: &str) -> (Vec<Value>, Vec<String>) {
    let processor = testing::parsed(text);
    let tree = serde_json::to_value(processor.tree()).expect("a tree");
    let nodes = tree["children"].as_array().cloned().unwrap_or_default();
    (nodes, testing::codes_at(&processor))
}

#[test]
fn alert_markers_stand_alone_on_their_line() {
    assert_eq!(alert_marker("[!NOTE]"), Some((Alert::Note, 7)));
    assert_eq!(alert_marker("[!tip] \nRest"), Some((Alert::Tip, 8)));
    assert_eq!(alert_marker("[!NOTE]\r\nRest"), Some((Alert::Note, 9)));
    assert_eq!(alert_marker("[!NOTE] \rRest"), Some((Alert::Note, 9)));
    assert_eq!(alert_marker("[!Caution]\t"), Some((Alert::Caution, 11)));
    assert_eq!(alert_marker("[!WARNING] text"), None);
    assert_eq!(alert_marker("[!OTHER]"), None);
    assert_eq!(alert_marker("[!NOTE"), None);
    assert_eq!(alert_marker("text"), None);
}

#[test]
fn an_alert_marker_alone_leaves_the_quote_without_its_first_paragraph() {
    let (nodes, _) = parsed("> [!NOTE]\n\n> [!TIP]\n>\n> The ferry leaves at nine.\n");
    assert_eq!(
        (&nodes[0]["alert"], &nodes[0]["children"]),
        (&Value::from("note"), &Value::Array(vec![]))
    );
    assert_eq!(
        nodes[1]["children"][0]["children"][0]["value"],
        "The ferry leaves at nine."
    );
}

#[test]
fn an_alert_in_a_file_with_crlf_line_endings_is_an_alert() {
    let (nodes, _) = parsed("> [!NOTE]\r\n> The water goes off on December 15.\r\n");
    assert_eq!(nodes[0]["alert"], "note");
    assert_eq!(
        nodes[0]["children"][0]["children"][0]["value"],
        "The water goes off on December 15."
    );
}

#[test]
fn a_math_fence_is_display_math() {
    let (nodes, _) = parsed("```math\nx^2\n```\n");
    assert_eq!(
        (&nodes[0]["type"], &nodes[0]["value"]),
        (&Value::from("math"), &Value::from("x^2"))
    );
}

#[test]
fn a_component_line_inside_an_html_block_is_w116() {
    let (_, codes) = parsed("<div>\n:: card[Tides]\n   ::: box\n    :: indented\n</div>\n");
    assert_eq!(codes, ["W116 2:1", "W116 3:4"]);
}

#[test]
fn a_rendered_blocks_info_string_never_gives_code_and_writes_alt_as_text() {
    let text = "```js component=plot\nexport default function mount() {}\n```\n\n```compmd component=plot signature\nrenders: plot\n```\n\n```plot {code=\"1\" alt=(md.doc.title)}\n1, 2\n```\n";
    assert_eq!(codes_at(text), ["F017 9:10", "F009 9:19", "W101 9:1"]);
}

#[test]
fn containers_past_the_nesting_limit_are_their_text_reported_once() {
    let opening = "::: box\n".repeat(NESTING + 2);
    let closing = "::: /box\n".repeat(NESTING + 2);
    let (nodes, codes) = parsed(&format!("{opening}Deep.\n{closing}"));
    assert_eq!(codes, [format!("F038 {}:1", NESTING + 1)]);
    let tree = serde_json::to_string(&nodes).expect("JSON");
    assert!(tree.contains("\"::: box\""), "the opener as text");
    assert!(tree.contains("\"::: /box\""), "the closer as text");
    assert!(tree.contains("Deep."));
}

#[test]
fn quotes_past_the_nesting_limit_are_their_text_reported_once() {
    let quoted = format!("{}Deep.\n", "> ".repeat(NESTING + 2));
    let (nodes, codes) = parsed(&quoted);
    assert_eq!(
        codes,
        [format!("F038 1:{}", 2 * NESTING + 1)],
        "at the quote past the limit"
    );
    assert!(
        serde_json::to_string(&nodes)
            .expect("JSON")
            .contains("Deep.")
    );
}

#[test]
fn a_list_past_the_nesting_limit_is_its_text() {
    let opening = "::: box\n".repeat(NESTING);
    let closing = "::: /box\n".repeat(NESTING);
    let (_, codes) = parsed(&format!("{opening}- A list\n  - nested\n{closing}"));
    assert_eq!(codes, [format!("F038 {}:1", NESTING + 1)]);
}
