//! `@compmd/core` documents every built-in (spec §7.3, §9), as a pack documents its components: an editor's hover on
//! `box` shows what one on a pack's `card` does, and each example works.

use super::CORE_TEXT;
use crate::context::RenderContext;
use crate::expand::Options;
use crate::tree::{Node, Signature};
use crate::{Ambient, ParseOptions, Processor};
use std::collections::HashMap;
use std::rc::Rc;

/// Each built-in's name and signature, in written order.
fn built_ins() -> Vec<(String, Signature)> {
    let core = Processor::new("core.comp.md", CORE_TEXT).parse(&ParseOptions::default());
    core.tree()
        .children
        .iter()
        .filter_map(|node| match node {
            Node::ComponentSignature(fence) => Some((fence.name.clone(), fence.signature.clone()?)),
            Node::ComponentDefinition(definition) => {
                Some((definition.name.clone(), definition.signature.clone()?))
            }
            _ => None,
        })
        .collect()
}

#[test]
fn every_built_in_documents_itself_its_params_and_its_slots() {
    let built_ins = built_ins();
    let names: Vec<&str> = built_ins.iter().map(|(name, _)| name.as_str()).collect();
    assert_eq!(
        names,
        [
            "box",
            "stack",
            "row",
            "grid",
            "if",
            "each",
            "value",
            "date-input",
            "number-input",
            "text-input",
            "select-input",
            "toggle-input"
        ],
        "spec §9's built-ins"
    );
    for (name, signature) in &built_ins {
        assert!(signature.doc().is_some(), "`{name}` has a doc");
        assert!(!signature.examples().is_empty(), "`{name}` has an example");
        for param in &signature.params {
            assert!(param.doc.is_some(), "`{name}`'s `{}` has a doc", param.name);
        }
        for slot in signature.slots.iter().flatten() {
            assert!(
                slot.doc.is_some(),
                "`{name}`'s slot `{}` has a doc",
                slot.name
            );
        }
    }
}

#[test]
fn every_built_ins_example_works() {
    let context = RenderContext {
        now: 0,
        tz: "UTC".into(),
        time: Rc::new(()),
        inputs: serde_json::Map::new(),
    };
    for (name, signature) in built_ins() {
        for example in signature.examples() {
            let processed = Processor::new("example.comp.md", example.source.clone())
                .parse(&ParseOptions::default())
                .resolve(HashMap::<String, String>::new(), (), &Ambient::default())
                .validate(&[])
                .load(context.clone(), (), ())
                .expand(&Options::default());
            assert_eq!(
                processed.diagnostics(),
                [],
                "`{name}`'s example:\n{}",
                example.source
            );
        }
    }
}
