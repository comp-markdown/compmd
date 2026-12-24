//! The preview, as an editor opens it (decision 13): `compmd.preview` on a document opens its page in the browser the
//! settings name, and the page gets what the server's processor read, and each change with the line being edited.

use crate::preview::testing::{get, go_to, listen, next_event, page_of, route_of};

use super::*;

/// A document that reads `tide.csv`.
const DOCUMENT: &str =
    "---\nmd:\n  data:\n    - from: ./tide.csv\n      as: tide\n---\n\n# Harbour notes\n";

/// Asks for the preview of the document `uri`, as request `id`.
fn preview(client: &Client, id: i32, uri: &str) -> Response {
    client.ask(
        id,
        "workspace/executeCommand",
        json!({ "command": "compmd.preview", "arguments": [uri] }),
    )
}

#[test]
fn the_command_opens_the_documents_preview_with_what_its_processor_read() {
    let dir = folder("preview");
    fs::write(dir.join("tide.csv"), "level\n2\n").expect("written");
    let uri = uri_of(&dir.join("notes.comp.md"));
    let settings = json!({ "capabilities": {}, "initializationOptions": { "preview": { "browser": "firefox" } } });
    let (client, initialized) = Client::start(settings);
    assert_eq!(
        initialized["capabilities"]["executeCommandProvider"]["commands"],
        json!([
            "compmd.preview",
            "compmd.addRegistry",
            "compmd.writeNewFile"
        ])
    );
    client.notify("textDocument/didOpen", json!({ "textDocument": { "uri": uri, "languageId": "compmd", "version": 1, "text": DOCUMENT } }));
    let url = preview(&client, 3, &uri)
        .result
        .expect("the page's address");
    let url = url.as_str().expect("an address").to_owned();
    assert_eq!(
        *client.opened.lock().expect("recorded"),
        [(url.clone(), Some("firefox".to_owned()))]
    );
    let again = preview(&client, 4, &uri).result.expect("the address");
    assert_eq!(again, url.as_str(), "the same preview, opened again");
    let (port, page) = page_of(&url);
    let (status, _, body) = get(port, &route_of(&page, "request"));
    assert_eq!(status, 200);
    let request: Value = serde_json::from_str(&body).expect("JSON");
    assert_eq!(request["path"], "notes.comp.md");
    assert_eq!(request["files"]["tide.csv"], "level\n2\n");
    let mut events = listen(port, &page);
    let (event, change) = next_event(&mut events);
    assert_eq!(
        (event.as_str(), &change["text"]),
        ("change", &json!(DOCUMENT))
    );
    let end = json!({ "line": 8, "character": 0 });
    client.notify("textDocument/didChange", json!({ "textDocument": { "uri": uri, "version": 2 }, "contentChanges": [{ "range": { "start": end, "end": end }, "text": "\nThe tide is in.\n" }] }));
    let (_, change) = next_event(&mut events);
    assert_eq!(change["line"], 11);
    assert!(
        change["text"]
            .as_str()
            .is_some_and(|text| text.ends_with("The tide is in.\n"))
    );
    fs::write(dir.join("wind.csv"), "speed\n12\n").expect("written");
    let windy = DOCUMENT.replace("tide", "wind");
    client.notify("textDocument/didChange", json!({ "textDocument": { "uri": uri, "version": 3 }, "contentChanges": [{ "text": windy }] }));
    let kinds = [next_event(&mut events).0, next_event(&mut events).0];
    assert!(
        kinds.contains(&"reload".to_owned()),
        "it reads another file: {kinds:?}"
    );
    let (_, _, body) = get(port, &route_of(&page, "request"));
    let request: Value = serde_json::from_str(&body).expect("JSON");
    assert_eq!(request["files"]["wind.csv"], "speed\n12\n");
    let (_, _, html) = go_to(port, &page);
    assert!(
        html.contains("\"own\":false"),
        "in no folder the editor opened"
    );
    client.stop();
}

#[test]
fn a_linked_document_is_shown_as_it_is_saved_and_as_the_editor_has_it_while_open() {
    let dir = folder("preview-links");
    let saved = "# Tides\n\nOut.\n";
    fs::write(dir.join("tides.md"), saved).expect("written");
    let uri = |name: &str| uri_of(&dir.join(name));
    let settings = json!({ "capabilities": {}, "workspaceFolders": [{ "uri": uri_of(&dir), "name": "notes" }] });
    let (client, _) = Client::start(settings);
    let open = |name: &str, text: &str| {
        client.notify("textDocument/didOpen", json!({ "textDocument": { "uri": uri(name), "languageId": "markdown", "version": 1, "text": text } }));
    };
    open("index.md", "[Tides](tides.md)\n");
    let url = preview(&client, 3, &uri("index.md"))
        .result
        .expect("the page's address");
    let (port, index) = page_of(url.as_str().expect("an address"));
    let tides = index.replace("index.md", "tides.md");
    assert_eq!(go_to(port, &tides).0, 200);
    let mut events = listen(port, &tides);
    let text = |events: &mut _| loop {
        let (event, data) = next_event(events);
        if event == "change" {
            break data["text"].as_str().expect("a text").to_owned();
        }
    };
    assert_eq!(text(&mut events), saved, "not open in the editor");
    let request = get(port, &route_of(&tides, "request")).2;
    assert!(request.contains("\"path\":\"tides.md\""), "{request}");
    fs::write(dir.join("tides.md"), "# Tides\n\nIn, saved.\n").expect("written");
    assert_eq!(text(&mut events), "# Tides\n\nIn, saved.\n");
    open("tides.md", "# Tides\n\nIn the editor.\n");
    assert_eq!(text(&mut events), "# Tides\n\nIn the editor.\n");
    client.notify(
        "textDocument/didClose",
        json!({ "textDocument": { "uri": uri("tides.md") } }),
    );
    assert_eq!(text(&mut events), "# Tides\n\nIn, saved.\n", "closed");
    client.stop();
}

#[test]
fn a_page_asked_for_again_of_a_document_open_in_the_editor_shows_it() {
    let dir = folder("preview-open");
    let uri = |name: &str| uri_of(&dir.join(name));
    fs::write(dir.join("tides.md"), "# Saved\n").expect("written");
    let settings = json!({ "capabilities": {}, "workspaceFolders": [{ "uri": uri_of(&dir), "name": "notes" }] });
    let (client, _) = Client::start(settings);
    for (name, text) in [("index.md", "# Index\n"), ("tides.md", "# Unsaved\n")] {
        client.notify("textDocument/didOpen", json!({ "textDocument": { "uri": uri(name), "languageId": "markdown", "version": 1, "text": text } }));
    }
    let url = preview(&client, 3, &uri("index.md"))
        .result
        .expect("the page's address");
    let (port, index) = page_of(url.as_str().expect("an address"));
    let mut events = listen(port, &index.replace("index.md", "tides.md"));
    assert_eq!(next_event(&mut events).1["text"], "# Unsaved\n");
    client.stop();
}

#[test]
fn a_document_in_a_folder_the_editor_opened_has_a_preview_that_writes_its_state_files() {
    let dir = folder("preview-own");
    let uri = uri_of(&dir.join("notes.comp.md"));
    let settings = json!({ "capabilities": {}, "workspaceFolders": [{ "uri": uri_of(&dir), "name": "notes" }], "initializationOptions": { "preview": { "browser": "firefox" } } });
    let (client, _) = Client::start(settings);
    client.notify("textDocument/didOpen", json!({ "textDocument": { "uri": uri, "languageId": "compmd", "version": 1, "text": "# Notes\n" } }));
    let url = preview(&client, 3, &uri)
        .result
        .expect("the page's address");
    let (port, page) = page_of(url.as_str().expect("an address"));
    let (_, _, html) = go_to(port, &page);
    assert!(html.contains("\"own\":true"), "{html}");
    client.stop();
}

#[test]
fn a_browser_that_cant_be_started_is_an_error_saying_where_the_page_is() {
    let dir = folder("preview-no-browser");
    let uri = uri_of(&dir.join("notes.comp.md"));
    let settings = json!({ "capabilities": {}, "initializationOptions": { "preview": { "browser": NO_SUCH_BROWSER } } });
    let (client, _) = Client::start(settings);
    client.notify("textDocument/didOpen", json!({ "textDocument": { "uri": uri, "languageId": "compmd", "version": 1, "text": "# Notes\n" } }));
    let error = preview(&client, 3, &uri).error.expect("refused");
    assert_eq!(error.code, ErrorCode::RequestFailed as i32);
    assert!(
        error
            .message
            .starts_with("the browser can't be opened at http://")
            && error.message.ends_with("there is no such browser"),
        "{}",
        error.message
    );
    client.stop();
}

/// Opens the preview of a document in the folder `name`, with the `preview` settings given: the messages the writer is
/// shown until the answer, and the address it gives.
fn shown_opening(name: &str, settings: &Value) -> (Vec<String>, String) {
    let uri = uri_of(&folder(name).join("notes.comp.md"));
    let (client, _) = Client::start(
        json!({ "capabilities": {}, "initializationOptions": { "preview": settings } }),
    );
    client.notify("textDocument/didOpen", json!({ "textDocument": { "uri": uri, "languageId": "compmd", "version": 1, "text": "# Notes\n" } }));
    client.send(Message::Request(Request::new(
        3.into(),
        "workspace/executeCommand".into(),
        json!({ "command": "compmd.preview", "arguments": [uri] }),
    )));
    let mut messages = Vec::new();
    let url = loop {
        match client.next() {
            Message::Notification(shown) if shown.method == ShowMessage::METHOD => {
                messages.push(shown.params["message"].as_str().expect("text").to_owned());
            }
            Message::Response(answer) => break answer.result.expect("the page's address"),
            _ => {}
        }
    };
    client.stop();
    (messages, url.as_str().expect("an address").to_owned())
}

#[test]
fn a_page_left_to_the_reader_is_shown_as_its_address() {
    let (messages, url) = shown_opening("preview-ssh", &json!({ "browser": READERS_BROWSER }));
    assert_eq!(messages.len(), 1, "{messages:?}");
    assert!(
        messages[0].starts_with(&format!("The preview is at {url}\n")),
        "{messages:?}"
    );
}

#[test]
fn a_port_the_settings_ask_for_that_is_taken_is_said_and_the_preview_is_on_another() {
    let held = std::net::TcpListener::bind("127.0.0.1:0").expect("a port");
    let taken = held.local_addr().expect("its address").port();
    let (messages, url) = shown_opening("preview-port", &json!({ "port": taken }));
    assert_eq!(messages.len(), 1, "{messages:?}");
    assert!(
        messages[0].contains(&format!("can't use port {taken} ")),
        "{messages:?}"
    );
    assert_ne!(page_of(&url).0, taken);
}

#[test]
fn a_command_this_server_doesnt_run_or_a_document_not_open_is_an_error() {
    let (client, _) = Client::start(json!({ "capabilities": {} }));
    let unknown = client.ask(
        3,
        "workspace/executeCommand",
        json!({ "command": "other", "arguments": [] }),
    );
    assert!(
        unknown
            .error
            .is_some_and(|error| error.message.contains("isn't a command"))
    );
    let closed = preview(&client, 4, "file:///nowhere/a.comp.md");
    assert!(
        closed
            .error
            .is_some_and(|error| error.message.contains("open in the editor"))
    );
    let malformed = client.ask(5, "workspace/executeCommand", json!({ "arguments": 1 }));
    assert!(malformed.error.is_some());
    assert_eq!(*client.opened.lock().expect("recorded"), []);
    client.stop();
}

#[test]
fn a_refactorings_new_file_is_written_by_the_server_never_over_one() {
    let dir = folder("new-file");
    let uri = uri_of(&dir.join("card.comp.md"));
    let (client, _) = Client::start(json!({ "capabilities": {} }));
    let write = |id: i32| {
        client.ask(
            id,
            "workspace/executeCommand",
            json!({ "command": "compmd.writeNewFile", "arguments": [uri, "# Card\n"] }),
        )
    };
    assert_eq!(write(3).result, Some(Value::Null));
    assert_eq!(
        fs::read_to_string(dir.join("card.comp.md")).expect("written"),
        "# Card\n"
    );
    let again = write(4).error.expect("refused");
    assert_eq!(again.code, ErrorCode::RequestFailed as i32);
    client.stop();
}
