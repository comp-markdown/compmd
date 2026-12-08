//! The host's object types through the protocol ([the host's object types], decision 2): the `objectTypes` setting,
//! sent at `initialize` or changed later, checks a document as the host's processing does, and a setting that isn't
//! the host's object types is said once.
//!
//! [the host's object types]: https://github.com/comp-markdown/compmd/blob/main/docs/host-object-types.md

use super::*;

/// A document with a field `Book` lacks and a comparison of a `Book` with a string, which the host's types refuse.
const TEXT: &str = "---\nmd:\n  data:\n    - from: host:book\n      as: book\n---\n\n:value[x]{of=(md.data.book.autor)}\n\n:value[y]{of=(md.data.book == \"book-17\" ? \"same\" : \"other\")}\n";

/// The host's object types, as the setting gives them.
fn book_types() -> Value {
    json!({
        "types": [{ "id": "Book", "label": "Book", "fields": [{ "id": "author", "label": "Author", "type": "string" }] }],
        "sources": { "book": "Book" }
    })
}

/// How many of `codes` are F024.
fn f024s(codes: &[String]) -> usize {
    codes.iter().filter(|code| *code == "F024").count()
}

#[test]
fn the_setting_checks_a_document_with_the_host_s_object_types_and_its_change_checks_it_again() {
    let dir = folder("object-types-setting");
    let uri = uri_of(&dir.join("a.comp.md"));
    let params =
        json!({ "capabilities": {}, "initializationOptions": { "objectTypes": book_types() } });
    let (client, _) = Client::start(params);
    client.notify("textDocument/didOpen", json!({ "textDocument": { "uri": uri, "languageId": "compmd", "version": 1, "text": TEXT } }));
    assert_eq!(f024s(&client.diagnostics()), 2, "both refused when checked");
    client.notify(
        "workspace/didChangeConfiguration",
        json!({ "settings": { "compmd": {} } }),
    );
    // Without types, the editor gives no host data: the source is null, whose `autor` fails when evaluated.
    assert_eq!(
        f024s(&client.diagnostics()),
        1,
        "checked again, without them"
    );
    client.stop();
}

#[test]
fn a_setting_that_isn_t_the_host_s_object_types_is_said_once() {
    let params =
        json!({ "capabilities": {}, "initializationOptions": { "objectTypes": { "type": [] } } });
    let (client, _) = Client::start(params);
    let shown = client.next_of("window/showMessage");
    assert!(
        shown["message"]
            .as_str()
            .is_some_and(|message| message
                .starts_with("the objectTypes setting isn't the host's object types")),
        "{shown}"
    );
    assert_eq!(shown["type"], 2, "a warning");
    client.stop();
}

#[test]
fn declarations_a_document_refuses_are_said_once() {
    let dir = folder("object-types-refused");
    let mut refused = book_types();
    refused["sources"]["book"] = json!("Shelf");
    let params = json!({ "capabilities": {}, "initializationOptions": { "objectTypes": refused } });
    let (client, _) = Client::start(params);
    let uri = uri_of(&dir.join("a.comp.md"));
    client.notify("textDocument/didOpen", json!({ "textDocument": { "uri": uri, "languageId": "compmd", "version": 1, "text": TEXT } }));
    let shown = client.next_of("window/showMessage");
    assert!(
        shown["message"]
            .as_str()
            .is_some_and(|message| message.contains("`Shelf` names no declared type")),
        "{shown}"
    );
    client.stop();
}
