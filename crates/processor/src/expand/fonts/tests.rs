//! `font-family` values expanded: a type token as is, a font of the document as its name in the tree, listed in the
//! root with its files; a name no font has, given at render, F009.

use crate::expand;
use crate::testing::{codes_at, expanded_beside};
use serde_json::{Value, json};

/// A document with its own font `harbour`, whose boxes name it, a type token, and a face its frontmatter gives.
const HARBOUR: &str = "---\nface: lighthouse\nmd:\n  fonts:\n    harbour:\n      files: [{from: ./harbour.woff2}]\n---\n\n::: box {font-family=harbour}\nHarbour.\n::: /box\n\n::: box {font-family=mono}\nMono.\n::: /box\n\n::: box {font-family=(md.doc.face)}\nLighthouse.\n::: /box\n";

/// The `font-family` each top-level box was given in the expanded tree, or `null` when it has none.
fn families(tree: &Value) -> Vec<Value> {
    tree["children"]
        .as_array()
        .into_iter()
        .flatten()
        .map(|node| {
            node["params"]
                .as_array()
                .into_iter()
                .flatten()
                .find(|param| param["key"] == "font-family")
                .map_or(Value::Null, |param| param["value"].clone())
        })
        .collect()
}

#[test]
fn a_documents_font_is_named_in_the_tree_and_listed_in_its_root() {
    let files = [("harbour.woff2", "")];
    let processor = expanded_beside(HARBOUR, &files, &expand::Options::default());
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    assert_eq!(
        codes_at(&processor),
        ["F009 17:22"],
        "a face given at render that no font has"
    );
    assert_eq!(
        families(&tree),
        [json!("harbour"), json!("mono"), Value::Null]
    );
    assert_eq!(tree["fonts"][0]["family"], "harbour", "{:#}", tree["fonts"]);
    assert_eq!(tree["fonts"][0]["files"][0]["url"], "./harbour.woff2");
    assert_eq!(tree["fonts"].as_array().map(Vec::len), Some(1));
}

#[test]
fn a_value_given_at_render_that_isnt_text_is_f024_and_absent() {
    let text = "---\nfaces: [harbour, mono]\nface: null\n---\n\n::: box {font-family=(md.doc.faces)}\nFaces.\n::: /box\n\n::: box {font-family=(md.doc.face)}\nNo face.\n::: /box\n";
    let processor = expanded_beside(text, &[], &expand::Options::default());
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    assert_eq!(
        codes_at(&processor),
        ["F024 6:23", "F024 10:23"],
        "a list, and `null`, are no font"
    );
    assert_eq!(families(&tree), [Value::Null, Value::Null]);
}

#[test]
fn a_font_from_an_import_that_failed_is_absent_without_another_code() {
    let text = "---\nmd:\n  import:\n    - from: ./look.comp.md\n      fonts: [quay]\n---\n\n::: box {font-family=quay}\nQuay.\n::: /box\n\n::: box {font-family=(\"quay\")}\nQuay, given at render.\n::: /box\n";
    let processor = expanded_beside(text, &[], &expand::Options::default());
    let tree = serde_json::to_value(processor.expanded()).expect("a tree");
    assert_eq!(codes_at(&processor), ["F026 4:13"], "the import's own");
    assert_eq!(families(&tree), [Value::Null, Value::Null]);
}
