use super::{SyntaxKind, all, named};
use crate::cel::ops::{BinaryOp, UnaryOp};
use crate::functions::examples::assert_example;

#[test]
fn every_operator_the_parser_takes_has_an_entry() {
    let ids: Vec<String> = all().into_iter().map(|entry| entry.id).collect();
    let unary = UnaryOp::ALL.iter().map(|op| match op {
        UnaryOp::Negate => "negate",
        UnaryOp::Not => op.name(),
    });
    let others = ["&&", "||", "?:", ".?", "[?", "[]"];
    for id in BinaryOp::ALL
        .iter()
        .map(|op| op.name())
        .chain(unary)
        .chain(others)
    {
        assert!(ids.iter().any(|known| known == id), "{id} has no entry");
    }
}

#[test]
fn every_example_gives_its_result() {
    for entry in all() {
        assert!(!entry.examples.is_empty(), "{} has an example", entry.id);
        for example in &entry.examples {
            assert_example(example);
        }
    }
}

#[test]
fn an_entry_is_found_by_its_id_and_says_what_it_is() {
    let conditional = named("?:").expect("the conditional");
    assert_eq!(conditional.kind, SyntaxKind::Operator);
    assert_eq!(conditional.written, ["c ? a : b"]);
    assert_eq!(
        named("raw string").map(|entry| entry.kind),
        Some(SyntaxKind::Literal)
    );
    assert_eq!(named("goto"), None);
    let json = serde_json::to_value(all()).expect("JSON");
    assert_eq!(json[0]["kind"], "operator");
}
