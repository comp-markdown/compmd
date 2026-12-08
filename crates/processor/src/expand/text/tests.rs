use super::*;
use crate::expand;
use crate::testing::{codes_at, expanded_beside};
use serde_json::{Value, json};

/// The expanded tree's top-level nodes beside `files`, and the codes and places of the diagnostics.
fn nodes_beside(text: &str, files: &[(&str, &str)]) -> (Vec<Value>, Vec<String>) {
    let processor = expanded_beside(text, files, &expand::Options::default());
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    let nodes = tree["children"].as_array().cloned().unwrap_or_default();
    (nodes, codes_at(&processor))
}

fn nodes(text: &str) -> (Vec<Value>, Vec<String>) {
    nodes_beside(text, &[])
}

/// The text a reader reads in `node`.
fn read(node: &Value) -> String {
    match node["value"].as_str() {
        Some(text) if node["type"] != "image" => text.to_string(),
        _ => node["children"]
            .as_array()
            .map(|children| children.iter().map(read).collect())
            .unwrap_or_default(),
    }
}

#[test]
fn urls_keep_their_structure() {
    assert_eq!(url_safe("acme/ray play?q=1#x"), "acme/ray%20play?q=1#x");
    assert_eq!(url_safe("é\"<>"), "%C3%A9%22%3C%3E");
}

#[test]
fn slots_are_named_by_their_path() {
    assert_eq!(slot_name("md.slot"), Some("default"));
    assert_eq!(slot_name("md.slot.footer"), Some("footer"));
    assert_eq!(slot_name("md.doc"), None);
}

#[test]
fn a_path_names_a_slot_with_underscores_for_its_hyphens() {
    assert!(names_slot("side_panel", "side-panel"));
    assert!(names_slot("footer", "footer"));
    assert!(!names_slot("side_panel", "side"));
}

#[test]
fn an_interpolation_writes_its_value_alone_in_a_paragraph_or_inline_and_null_as_nothing() {
    let (nodes, codes) = nodes(
        "---\ntitle: Harbour\nnote: null\n---\n\n{{md.doc.title}}\n\nNotes:{{md.doc.note}} none.\n",
    );
    assert_eq!(codes, Vec::<String>::new());
    assert_eq!(nodes[0]["type"], "paragraph");
    assert_eq!(read(&nodes[0]), "Harbour");
    assert_eq!(read(&nodes[1]), "Notes: none.");
}

#[test]
fn a_slot_of_one_paragraph_placed_inline_gives_its_text() {
    let text = "```compmd component=said\nslots: [default, who]\n---\nShe said: {{md.slot}}, wrote {{md.slot.who}}.\n```\n\n::: said\nThe ferry is late\n\n:: #who\nAna\n::: /said\n";
    let (nodes, codes) = nodes(text);
    assert_eq!(codes, Vec::<String>::new());
    assert_eq!(read(&nodes[0]), "She said: The ferry is late, wrote Ana.");
}

#[test]
fn a_template_slot_placed_in_a_body_is_its_content_for_each_element() {
    let text = "---\ntasks: [{title: Write}, {title: Build}]\n---\n\n```compmd component=board\nparams:\n  rows: array\n  as: name\nslots:\n  default: {each: rows, as: as}\n---\n{{md.slot}}\n```\n\n::: board {rows=(md.doc.tasks) as=t}\n**{{t.title}}**, {{md.loop.number}}\n::: /board\n";
    let (nodes, codes) = nodes(text);
    assert_eq!(codes, Vec::<String>::new());
    let placed = nodes[0]["children"].as_array().cloned().unwrap_or_default();
    let read: Vec<String> = placed.iter().map(read).collect();
    assert_eq!(read, ["Write, 1", "Build, 2"], "in the board's box");
}

#[test]
fn md_fallback_and_md_slot_outside_a_definition_are_f014_and_stay_as_written() {
    let (nodes, codes) = nodes("Before {{md.fallback}} and {{md.slot}}.\n\n{{md.slot}}\n");
    assert_eq!(
        codes,
        ["F014 1:10", "F014 1:30", "F014 3:3"],
        "no slot to name"
    );
    assert_eq!(read(&nodes[0]), "Before {{md.fallback}} and {{md.slot}}.");
}

#[test]
fn md_fallback_is_the_written_fallback_or_a_blocks_alt_or_code_as_text() {
    let text = "```compmd component=badge\n---\n**{{md.fallback}}** ![{{md.fallback}}](badge.png)\n```\n\n:: badge[New *today*]\n\n```compmd component=shout\nrenders: shout\n---\n{{md.fallback}}\n```\n\n```shout {alt=\"All aboard\"}\nall aboard\n```\n\n```shout\nlast call\n```\n";
    let (nodes, codes) = nodes(text);
    assert_eq!(codes, ["W101 18:1"], "the last block has no `alt`");
    assert_eq!(read(&nodes[0]), "New today ", "and the image");
    let image = &nodes[0]["children"][0]["children"][2];
    assert_eq!(image["alt"], "New today", "in the badge's box");
    assert_eq!(read(&nodes[1]), "All aboard");
    assert_eq!(read(&nodes[2]), "last call");
}

#[test]
fn an_interpolated_url_is_percent_encoded_and_never_given_a_scheme_but_the_webs() {
    let text = "---\nslug: harbour notes\nscheme: javascript\nalt: The quay\n---\n\n[The notes](https://example.com/{{md.doc.slug}}) and [a trick]({{md.doc.scheme}}:alert(1)).\n\n![{{md.doc.alt}}]({{md.doc.scheme}}:x.png)\n\n![{{md.doc.alt}}, {{md.doc.missing}}](quay.png)\n";
    let (nodes, codes) = nodes(text);
    assert_eq!(codes, ["F014 11:21", "W109 7:54", "W109 9:1"]);
    let link = &nodes[0]["children"][0];
    assert_eq!(link["url"], "https://example.com/harbour%20notes");
    assert_eq!(read(&nodes[0]), "The notes and a trick.");
    assert_eq!(
        nodes[1]["children"][0],
        json!({ "type": "text", "value": "The quay" })
    );
    assert_eq!(
        nodes[2]["children"][0]["alt"],
        "The quay, {{md.doc.missing}}"
    );
}

#[test]
fn a_url_keeps_an_interpolation_it_cant_write_as_written() {
    let text = "---\nports: [Oslo, Bergen]\nslug: tides\n---\n\n[Ports](https://example.com/{{md.doc.missing}}/{{md.doc.ports}}) and [tides](notes-{{md.doc.slug}}).\n";
    let (nodes, codes) = nodes(text);
    assert_eq!(codes, ["F014 6:31"]);
    assert_eq!(
        nodes[0]["children"][0]["url"],
        "https://example.com/{{md.doc.missing}}/{{md.doc.ports}}"
    );
    assert_eq!(
        nodes[0]["children"][2]["url"], "notes-tides",
        "text before it that can't hold a scheme's end"
    );
}

#[test]
fn a_url_is_resolved_against_the_document_that_wrote_it_and_kept_when_it_leaves_the_root() {
    let card = "---\nmd:\n  export:\n    names: [card]\n---\n\n```compmd component=card\nparams:\n  to: string\n---\n[Go]({{to}}), [home](../index.comp.md) or [out](../../outside.comp.md)\n```\n";
    let text = "---\nmd:\n  import:\n    - from: ./lib/card.comp.md\n      names: [card]\n---\n\n:: card[Tides] {to=./tides.comp.md}\n";
    let (nodes, codes) = nodes_beside(text, &[("lib/card.comp.md", card)]);
    assert_eq!(codes, ["F026 11:43"], "in the card");
    let links = &nodes[0]["children"][0]["children"];
    assert_eq!(
        (&links[0]["url"], &links[2]["url"], &links[4]["url"]),
        (
            &json!("./tides.comp.md"),
            &json!("./index.comp.md"),
            &json!("../../outside.comp.md")
        ),
        "the caller's path from the caller, the card's from the card, one leaving the root as written"
    );
}
