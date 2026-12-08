//! Markdown's own nodes expanded, and an example's box.

use crate::expand;
use crate::parse::TextEdit;
use crate::testing::{codes_at, expanded};
use serde_json::{Value, json};

fn nodes(text: &str) -> Vec<Value> {
    let processor = expanded(text, &expand::Options::default());
    assert_eq!(codes_at(&processor), Vec::<String>::new());
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    tree["children"].as_array().cloned().unwrap_or_default()
}

#[test]
fn footnotes_and_references_keep_their_identifiers() {
    let text = "The tide turns at six.[^tide] ![The quay][quay]\n\n[^tide]: By the harbour's **own** clock.\n\n[quay]: quay.png\n";
    let nodes = nodes(text);
    let paragraph = &nodes[0]["children"];
    assert_eq!(paragraph[1]["type"], "footnoteReference");
    assert_eq!(paragraph[1]["identifier"], "tide");
    assert_eq!(paragraph[3]["type"], "imageReference");
    assert_eq!(paragraph[3]["identifier"], "quay");
    let footnote = nodes
        .iter()
        .find(|node| node["type"] == "footnoteDefinition")
        .expect("the footnote");
    assert_eq!(footnote["label"], "tide");
    assert_eq!(footnote["children"][0]["children"][1]["type"], "strong");
}

#[test]
fn an_example_keeps_the_box_params_it_is_given() {
    let nodes = nodes("```compmd {render=both .wide padding=m}\nA *small* note.\n```\n");
    let params = nodes[0]["params"].as_array().cloned().unwrap_or_default();
    let keys: Vec<&Value> = params.iter().map(|param| &param["key"]).collect();
    assert_eq!(keys, [&json!("padding"), &json!("class")]);
    assert_eq!(nodes[0]["render"], "both");
}

#[test]
fn a_box_holding_text_has_no_zoom_control_so_its_zoom_is_w131() {
    let processor = expanded(
        "::: box {zoom=fit}\nThe harbour at dawn.\n::: /box\n",
        &expand::Options::default(),
    );
    assert_eq!(codes_at(&processor), ["W131 1:10"]);
}

#[test]
fn an_edit_above_moves_the_origins_of_a_containers_slots() {
    let text = "::: panel\nLeft.\n\n:: #end\nRight.\n::: /panel\n";
    let panel = "```jsx component=panel runtime=react@19\nexport default () => null;\n```\n\n```compmd component=panel signature\nslots: [default, end]\n```\n\n";
    let options = expand::Options {
        origins: true,
        ..expand::Options::default()
    };
    let processor = expanded(&format!("{panel}{text}"), &options);
    let slot_line = |processor: &crate::processor::Processor<crate::processor::Expanded>| {
        let tree = serde_json::to_value(processor.expanded()).expect("a tree");
        let panel = tree["children"]
            .as_array()
            .into_iter()
            .flatten()
            .find(|node| node["type"] == "componentContainer")
            .cloned()
            .unwrap_or_else(|| panic!("a panel: {tree:#}"));
        panel["slots"][0]["origin"]["start"]["line"].clone()
    };
    assert_eq!(slot_line(&processor), json!(12), "at `:: #end`");
    let edited = processor.edit(&TextEdit {
        start: 0,
        end: 0,
        text: "Notes.\n\n".into(),
    });
    assert_eq!(slot_line(&edited), json!(14));
}

#[test]
fn a_container_closed_by_recovery_ends_where_its_last_slot_does() {
    let panel = "```jsx component=panel runtime=react@19\nexport default () => null;\n```\n\n```compmd component=panel signature\nslots: [default, end]\n```\n\n";
    let options = expand::Options {
        origins: true,
        ..expand::Options::default()
    };
    let processor = expanded(
        &format!("{panel}::: panel\nLeft.\n\n:: #end\nRight.\n"),
        &options,
    );
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    let end = tree["children"]
        .as_array()
        .into_iter()
        .flatten()
        .find(|node| node["type"] == "componentContainer")
        .map(|panel| panel["origin"]["end"].clone());
    assert_eq!(
        end,
        Some(json!({ "line": 13, "column": 7, "offset": 166 })),
        "the end of `Right.`"
    );
}

#[test]
fn a_heading_added_before_one_of_the_same_text_moves_its_anchor() {
    let text = "Intro.\n\n# Tides\n\nLow at six.\n";
    let processor = expanded(text, &expand::Options::default());
    let processor = processor.edit(&TextEdit {
        start: 0,
        end: 6,
        text: "# Tides".into(),
    });
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    let anchors: Vec<&Value> = tree["children"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|node| node["type"] == "heading")
        .map(|node| &node["anchor"])
        .collect();
    assert_eq!(anchors, [&json!("tides"), &json!("tides-1")]);
}
