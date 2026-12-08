//! A document checked with the host's object types: from the setting or the file the configuration names, and
//! declarations refused.

use super::*;

/// A document reading `md.data.book`, a `host:` source, with a field `Book` lacks and a comparison with a string.
const BOOK_DOCUMENT: &str = "---\nmd:\n  data:\n    - from: host:book\n      as: book\n---\n\n:value[x]{of=(md.data.book.autor)}\n\n:value[y]{of=(md.data.book == \"book-17\" ? \"same\" : \"other\")}\n";

/// The host's declarations of `Book`, with the source `book` of that type.
fn book_types() -> crate::object_types::ObjectTypeDeclarations {
    crate::object_types::ObjectTypeDeclarations::from_value(
        &serde_json::json!({
            "types": [{ "id": "Book", "label": "Book", "fields": [{ "id": "author", "label": "Author", "type": "string" }] }],
            "sources": { "book": "Book" }
        }),
        "the test",
    )
    .expect("declarations")
}

#[test]
fn a_document_is_checked_with_the_host_s_object_types_from_the_setting_or_the_file() {
    // Neither: `md.data.book` is `dyn`, so nothing is refused when checked. The editor gives no host data, so the
    // source is null (F026): reading `autor` of null fails when evaluated, and the comparison is false.
    let root = project();
    let f024s = |codes: &[String]| codes.iter().filter(|code| *code == "F024").count();
    let (jobs, posted) = worker(&root, BOOK_DOCUMENT);
    let (_, plain) = codes(&posted);
    assert_eq!(f024s(&plain), 1, "{plain:?}");
    let _ = jobs.send(Job::Close);

    // The setting: both found when checked.
    let setting = SettingTypes::default();
    setting.set(Some(book_types()));
    let (jobs, posted) = worker_with(&root, BOOK_DOCUMENT, setting.clone());
    let (_, typed) = codes(&posted);
    assert_eq!(f024s(&typed), 2, "{typed:?}");
    // The setting changed: the document is checked again with what it is now.
    setting.set(None);
    let _ = jobs.send(Job::Reload);
    let (_, again) = codes(&posted);
    assert_eq!(f024s(&again), 1, "{again:?}");
    let _ = jobs.send(Job::Close);

    // The file the configuration names.
    fs::write(
        root.join("compmd.config.json"),
        r#"{"editor": {"objectTypes": "./object-types.json"}}"#,
    )
    .expect("written");
    fs::write(
        root.join("object-types.json"),
        r#"{"types": [{"id": "Book", "label": "Book", "fields": [{"id": "author", "label": "Author", "type": "string"}]}], "sources": {"book": "Book"}}"#,
    )
    .expect("written");
    let (jobs, posted) = worker(&root, BOOK_DOCUMENT);
    let (_, filed) = codes(&posted);
    assert_eq!(f024s(&filed), 2, "{filed:?}");
    let _ = jobs.send(Job::Close);
}

#[test]
fn refused_declarations_are_said_and_the_document_checked_without_them() {
    let root = project();
    let setting = SettingTypes::default();
    let mut refused = book_types();
    refused.sources.insert("book".into(), "Shelf".into());
    setting.set(Some(refused));
    let (jobs, posted) = worker_with(&root, BOOK_DOCUMENT, setting);
    let message = loop {
        if let Output::Message(message) = posted.recv().expect("posted") {
            break message;
        }
    };
    assert!(
        message.contains("`Shelf` names no declared type"),
        "{message}"
    );
    let (_, codes) = codes(&posted);
    assert_eq!(
        codes.iter().filter(|code| *code == "F024").count(),
        1,
        "checked without them, as with none: {codes:?}"
    );
    let _ = jobs.send(Job::Close);
}
