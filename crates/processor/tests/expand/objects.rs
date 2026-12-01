//! A host's objects in a document (spec §8.6), beyond the conformance set: an object given to a component's param,
//! which takes JSON, and `$object` from a host that declares no types.

use super::{Setup, render};
use crate::common::at;
use serde_json::json;

/// A document with a book from the host, and a card that takes a record.
const CARD: &str = "---\nmd:\n  data:\n    - from: host:book\n      as: book\n---\n\n```compmd component=card\nparams:\n  book: object?\n---\n{{book.title}}\n```\n\n";

fn library() -> Setup {
    Setup {
        host: json!({ "book": { "$object": "Book", "id": "b1" } }),
        objects: json!({
            "types": [{ "id": "Book", "label": "Book", "fields": [{ "id": "title", "label": "Title", "type": "string" }] }],
            "objects": { "Book": { "b1": { "title": "Dune" } } }
        }),
        ..Setup::default()
    }
}

#[test]
fn an_object_given_to_a_components_param_is_f024_and_left_out() {
    let whole = render(
        &format!("{CARD}:: card[C] {{book=(md.data.book)}}\n"),
        library(),
    );
    assert!(
        whole.found.contains(&at("F024", 15, 18)),
        "{:?}",
        whole.found
    );
    let in_a_list = render(
        &format!("{CARD}:: card[C] {{book=({{\"all\": [md.data.book]}})}}\n"),
        library(),
    );
    assert!(
        in_a_list.found.contains(&at("F024", 15, 18)),
        "{:?}",
        in_a_list.found
    );
}

#[test]
fn a_record_built_from_an_objects_fields_is_given() {
    let rendered = render(
        &format!("{CARD}:: card[C] {{book=({{\"title\": md.data.book.title}})}}\n"),
        library(),
    );
    assert_eq!(rendered.found, Vec::new());
    assert_eq!(super::text(&rendered.tree), "Dune");
}

#[test]
fn object_values_from_a_host_that_declares_no_types_are_f026() {
    let setup = Setup {
        host: json!({ "book": { "$object": "Book", "id": "b1" } }),
        ..Setup::default()
    };
    let rendered = render(&format!("{CARD}Text.\n"), setup);
    assert_eq!(rendered.found, [at("F026", 4, 13)]);
}
