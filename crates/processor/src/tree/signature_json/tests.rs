use serde_json::{Value, json};

use super::super::{DeclaredType, DefaultValue, Headings, ParamValue, Print, Signature, TypeName};
use crate::{ParseOptions, Processor};

/// A document whose definitions and signature fences use every part of a signature's JSON.
const DOCUMENT: &str = r#"
```compmd component=card
params:
  title: string
  tone: subtle | strong = subtle
  count: number = (size(md.data.rows))
  label: string = "Step {{md.doc.n}}"
  open: boolean = true
  width: length?
  picked: input<string>
  level: input<L | M>
  pattern: grid = .wide
  anchor: name = #intro
  rows: array = ["a"]
  size:
    type: number
    default: 3
    doc: How big, in rem.
slots:
  default:
  footer:
    doc: What goes under it.
  row: {each: rows, as: item}
headings: absolute
doc: A card.
examples:
  - ":: card[A card] {title=Hi}"
---
A card.
```

```jsx component=chart
export default () => null;
```

```compmd component=chart signature
params:
  code: string
renders: [chart]
print: fallback
```
"#;

/// Every `signature` object in `tree`.
fn signatures(tree: &Value, found: &mut Vec<Value>) {
    match tree {
        Value::Object(map) => {
            for (key, value) in map {
                if key == "signature" && value.is_object() {
                    found.push(value.clone());
                }
                signatures(value, found);
            }
        }
        Value::Array(items) => items.iter().for_each(|item| signatures(item, found)),
        _ => {}
    }
}

/// The signatures `DOCUMENT` parses to, as JSON.
fn parsed() -> Vec<Value> {
    let processor = Processor::new("card.comp.md", DOCUMENT).parse(&ParseOptions::default());
    let tree = serde_json::to_value(processor.tree()).expect("a tree is JSON");
    let mut found = Vec::new();
    signatures(&tree, &mut found);
    found
}

#[test]
fn reads_back_what_the_parse_tree_writes() {
    let written = parsed();
    assert_eq!(
        written.len(),
        2,
        "the definition's and the fence's: {written:#?}"
    );
    for json in written {
        let signature = Signature::from_json(&json).expect("a signature's JSON");
        assert_eq!(serde_json::to_value(&signature).ok(), Some(json));
    }
}

#[test]
fn gives_each_part_its_type() {
    let written = parsed();
    let card = Signature::from_json(&written[0]).expect("the card's");
    assert_eq!(card.headings, Headings::Absolute);
    assert_eq!(card.doc(), Some("A card."));
    assert_eq!(card.examples()[0].source, ":: card[A card] {title=Hi}");
    let title = &card.params[0];
    assert_eq!(title.declared, DeclaredType::Name(TypeName::String));
    assert!(!title.optional);
    assert!(matches!(
        &card.params[2].default,
        Some(DefaultValue::Param(ParamValue::Expr(expression))) if expression == "size(md.data.rows)"
    ));
    assert_eq!(card.params[11].doc.as_deref(), Some("How big, in rem."));
    let slots = card.slots.as_ref().expect("its slots");
    assert_eq!(slots[1].doc.as_deref(), Some("What goes under it."));
    assert_eq!(
        slots[2].template.as_ref().map(|t| t.each.as_str()),
        Some("rows")
    );
    let chart = Signature::from_json(&written[1]).expect("the chart's");
    assert_eq!(chart.renders, Some(vec!["chart".to_owned()]));
    assert_eq!(chart.print, Print::Fallback);
    assert_eq!(chart.slots, None);
    assert_eq!(chart.doc(), None);
}

#[test]
fn reads_back_what_a_file_param_takes() {
    let json = json!({
        "params": [{
            "name": "src", "type": "file", "optional": false, "default": null, "doc": null,
            "accept": ["application/pdf", ".pdf"], "read": false
        }],
        "slots": null,
        "headings": "relative",
    });
    let signature = Signature::from_json(&json).expect("a signature");
    assert_eq!(
        signature.params[0].accept.as_deref(),
        Some(["application/pdf".to_owned(), ".pdf".to_owned()].as_slice())
    );
    assert_eq!(signature.params[0].read, Some(false));
    assert_eq!(serde_json::to_value(&signature).unwrap(), json);
}

#[test]
fn reads_back_a_writable_file_param() {
    let json = json!({
        "params": [{
            "name": "src", "type": "file", "optional": false, "default": null, "doc": null,
            "accept": [".excalidraw"], "write": true
        }],
        "slots": null,
        "headings": "relative",
    });
    let signature = Signature::from_json(&json).expect("a signature");
    assert_eq!(signature.params[0].write, Some(true));
    assert_eq!(serde_json::to_value(&signature).unwrap(), json);
}

#[test]
fn reads_a_signature_with_only_what_it_needs() {
    let signature = Signature::from_json(&json!({ "params": [] })).expect("a signature");
    assert_eq!(signature, Signature::default());
}

#[test]
fn reads_how_tools_list_the_component() {
    let listed = Signature::from_json(&json!({
        "params": [], "parent": "timeline", "category": "history", "keywords": ["date", "milestone"]
    }))
    .expect("a signature");
    assert_eq!(listed.parent(), Some("timeline"));
    assert_eq!(listed.category(), Some("history"));
    assert_eq!(listed.keywords(), ["date", "milestone"]);
    let plain = Signature::from_json(&json!({ "params": [] })).expect("a signature");
    assert_eq!(
        (plain.parent(), plain.category(), plain.keywords().len()),
        (None, None, 0)
    );
}

#[test]
fn refuses_what_isnt_a_signature() {
    let declaration = |declaration: Value| json!({ "params": [declaration] });
    let param = json!({ "name": "n", "type": "string", "optional": false });
    for json in [
        json!(null),
        json!({}),
        json!({ "params": {} }),
        json!({ "params": [], "slots": "default" }),
        json!({ "params": [], "slots": [{ "name": "row", "each": "rows" }] }),
        json!({ "params": [], "slots": [7] }),
        json!({ "params": [], "headings": "sideways" }),
        json!({ "params": [], "headings": 1 }),
        json!({ "params": [], "renders": "chart" }),
        json!({ "params": [], "renders": [1] }),
        json!({ "params": [], "print": "hidden" }),
        json!({ "params": [], "print": 1 }),
        json!({ "params": [], "doc": 1 }),
        json!({ "params": [], "examples": "one" }),
        json!({ "params": [], "parent": 1 }),
        json!({ "params": [], "category": ["layout"] }),
        json!({ "params": [], "keywords": "design" }),
        declaration(json!({ "type": "string", "optional": false })),
        declaration(json!({ "name": "n", "optional": false })),
        declaration(json!({ "name": "n", "type": 1, "optional": false })),
        declaration(json!({ "name": "n", "type": { "enum": "a" }, "optional": false })),
        declaration(json!({ "name": "n", "type": "string" })),
        declaration(json!({ "name": "n", "type": "string", "optional": false, "doc": 2 })),
        declaration(json!({ "name": "n", "type": "file", "optional": false, "accept": ".pdf" })),
        declaration(json!({ "name": "n", "type": "file", "optional": false, "read": "no" })),
        declaration(json!({ "name": "n", "type": "file", "optional": false, "write": "yes" })),
        declaration(
            json!({ "name": "n", "type": "string", "optional": false, "default": { "kind": "other", "value": 1 } }),
        ),
        declaration(
            json!({ "name": "n", "type": "string", "optional": false, "default": { "kind": "bare" } }),
        ),
        declaration(
            json!({ "name": "n", "type": "string", "optional": false, "default": { "kind": "bare", "value": 1 } }),
        ),
        declaration(
            json!({ "name": "n", "type": "string", "optional": false, "default": { "kind": "string", "value": [{ "type": "other" }] } }),
        ),
        declaration(
            json!({ "name": "n", "type": "string", "optional": false, "default": { "kind": "string", "value": "text" } }),
        ),
    ] {
        assert_eq!(Signature::from_json(&json), None, "{json}");
    }
    assert!(Signature::from_json(&declaration(param)).is_some());
}
