//! A host's object's hint: its type, its fields with their labels and docs (spec §8.6).

use super::*;

/// The hint at the caret of `text`, a document whose `host:` source `book` is the host's `Book` (spec §8.6).
fn with_book(text: &str) -> Value {
    use crate::context::RenderContext;
    use crate::expand::Options;
    use crate::host::{ObjectTypes, TypeDeclaration};
    use crate::{Ambient, ParseOptions, Processor};
    use std::collections::BTreeMap;
    use std::rc::Rc;

    let declared: Vec<TypeDeclaration> = serde_json::from_value(json!([
        { "id": "Book", "label": "Book", "fields": [
            { "id": "title", "label": "Title", "type": "string" },
            { "id": "due_date", "label": "Due date", "type": "date?", "doc": "When it goes back to the library." },
            { "id": "lent", "label": "Lent", "type": "timestamp?" },
            { "id": "loan", "label": "loan", "type": "duration" } ] }
    ]))
    .expect("declarations");
    let sources = BTreeMap::from([("book".to_string(), "Book".to_string())]);
    let types = ObjectTypes::new(&declared)
        .and_then(|types| types.with_sources(&sources))
        .expect("well declared");
    let frontmatter = "---\nmd:\n  data:\n    - from: host:book\n      as: book\n---\n\n";
    let offset =
        frontmatter.chars().count() + text.chars().position(|c| c == CARET).expect("a caret");
    let text = format!("{frontmatter}{}", text.replacen(CARET, "", 1));
    let context = RenderContext {
        now: 0,
        tz: "UTC".into(),
        time: Rc::new(()),
        inputs: serde_json::Map::default(),
    };
    let processor = Processor::new("a.comp.md", text)
        .parse(&ParseOptions::default())
        .declaring(Rc::new(types))
        .resolve((), (), &Ambient::default())
        .validate(&[])
        .load(context, (), ())
        .expand(&Options::default());
    serde_json::to_value(processor.hint_at(offset)).expect("JSON")
}

#[test]
fn a_host_s_object_offers_its_fields_with_their_labels_and_docs() {
    let after = with_book(&format!(":value[x]{{of=(md.data.book.{CARET})}}\n"));
    let offered: Vec<&str> = texts(&after)
        .into_iter()
        .filter(|text| ["title", "due_date"].contains(text))
        .collect();
    assert_eq!(offered, ["title", "due_date"], "in declared order");
    let due = after["completions"]
        .as_array()
        .and_then(|completions| {
            completions
                .iter()
                .find(|completion| completion["text"] == "due_date")
        })
        .expect("due_date");
    assert_eq!(due["detail"], "optional(date)");
    assert_eq!(
        due["doc"],
        "`Due date` (`due_date`), a field of `Book`\n\nWhen it goes back to the library."
    );
    let book = with_book(&format!(":value[x]{{of=(md.data.bo{CARET}ok.title)}}\n"));
    assert_eq!(book["subject"]["name"]["type"], "Book");
    assert_eq!(
        book["subject"]["name"]["fields"],
        json!([
            "title: string",
            "due_date: optional(date)",
            "lent: optional(timestamp)",
            "loan: duration"
        ])
    );
    let loan = with_book(&format!(":value[x]{{of=(md.data.book.lo{CARET})}}\n"));
    let offered = loan["completions"].as_array().and_then(|completions| {
        completions
            .iter()
            .find(|completion| completion["text"] == "loan")
    });
    assert_eq!(
        offered.map(|loan| (&loan["detail"], &loan["doc"])),
        Some((&json!("duration"), &json!("`loan`, a field of `Book`"))),
        "a label that is its id is written once"
    );
    let title = with_book(&format!(":value[x]{{of=(md.data.book.ti{CARET}tle)}}\n"));
    assert_eq!(
        title["subject"]["name"]["about"],
        "`Title` (`title`), a field of `Book`"
    );
}
