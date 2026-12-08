use super::*;
use crate::expand;
use crate::testing::{codes_at, expanded};
use serde_json::json;

#[test]
fn an_input_without_a_default_starts_empty() {
    let name = |name| DeclaredType::Name(name);
    assert_eq!(empty(&name(TypeName::String), false), json!(""));
    assert_eq!(empty(&name(TypeName::Number), false), json!(0));
    assert_eq!(empty(&name(TypeName::Boolean), false), json!(false));
    assert_eq!(empty(&name(TypeName::Array), false), json!([]));
    assert_eq!(empty(&name(TypeName::Object), false), json!({}));
    let members = vec!["all".to_string(), "eu".to_string()];
    assert_eq!(empty(&DeclaredType::Enum { members }, false), json!("all"));
    assert_eq!(empty(&name(TypeName::Date), false), Json::Null);
    assert_eq!(empty(&name(TypeName::String), true), Json::Null);
}

#[test]
fn a_default_is_written_as_a_param_value_is_its_interpolations_filled_in() {
    let text = "---\ntitle: Harbour\nmd:\n  inputs:\n    label: string = \"Notes on {{md.doc.title}}\"\n    sizes: array = [1, 2]\n    open: boolean = true\n---\n\n{{md.input.label}}, :value[none]{of=(string(size(md.input.sizes)))} sizes, open: :value[no]{of=(string(md.input.open))}.\n";
    let processor = expanded(text, &expand::Options::default());
    assert_eq!(codes_at(&processor), Vec::<String>::new());
    let tree = serde_json::to_string(processor.expanded()).expect("a tree");
    assert!(
        tree.contains("Notes on Harbour, 2 sizes, open: true."),
        "{tree}"
    );
}

#[test]
fn a_default_written_in_yaml_is_its_value() {
    let text = "---\nmd:\n  inputs:\n    port:\n      type: string\n      default: Harbour\n      doc: Where the boat lies.\n---\n\nAt {{md.input.port}}.\n";
    let processor = expanded(text, &expand::Options::default());
    assert_eq!(codes_at(&processor), Vec::<String>::new());
    let tree = serde_json::to_string(processor.expanded()).expect("a tree");
    assert!(tree.contains("At Harbour."), "{tree}");
}

#[test]
fn a_default_starting_with_a_dot_is_text_and_a_bound_input_type_is_dyn() {
    let text = "---\nmd:\n  inputs:\n    tone: string = .warm\n    bound: input<string>\n---\n\nTone {{md.input.tone}}.\n";
    let processor = expanded(text, &expand::Options::default());
    assert_eq!(codes_at(&processor), ["F010 5:5"], "`bound` has no default");
    let tree = serde_json::to_string(processor.expanded()).expect("a tree");
    assert!(tree.contains("Tone .warm."), "{tree}");
    assert!(
        tree.contains(r#""bound":{"type":"dyn","value":null}"#),
        "{tree}"
    );
}

#[test]
fn a_default_that_fails_to_evaluate_is_f024_at_the_input_and_null() {
    let text = "---\nmd:\n  inputs:\n    count: number = (double(int('x')))\n---\n";
    let processor = expanded(text, &expand::Options::default());
    assert_eq!(codes_at(&processor), ["F024 4:5"]);
}
