//! The document as its page gets it: its request once given, and the events for each change and new request.

use serde_json::json;

use super::*;

#[test]
fn the_request_is_served_once_given() {
    let preview = TestPreview::start();
    let (page, port, path) = preview.show(Path::new("/no/project"), "notes.comp.md");
    let request = route_of(&path, "request");
    assert_eq!(get(port, &request).0, 503, "not yet");
    page.set_request(&json!({ "path": "notes.comp.md", "files": {} }));
    let (status, head, body) = get(port, &request);
    assert_eq!(status, 200);
    assert!(head.contains("application/json"), "{head}");
    assert_eq!(
        serde_json::from_str::<Value>(&body).expect("JSON")["path"],
        "notes.comp.md"
    );
    let other = request.replace("notes", "other");
    assert_eq!(get(port, &other).0, 503, "another document");
}

#[test]
fn each_change_and_a_new_request_are_events_and_a_new_page_gets_the_last_change() {
    let preview = TestPreview::start();
    let (page, port, path) = preview.show(Path::new("/no/project"), "notes.comp.md");
    let mut first = listen(port, &path);
    page.change("# Harbour notes\n", 1);
    assert_eq!(
        next_event(&mut first),
        (
            "change".to_owned(),
            json!({ "text": "# Harbour notes\n", "line": 1 })
        )
    );
    page.set_request(&json!({ "path": "notes.comp.md" }));
    page.set_request(&json!({ "path": "notes.comp.md" }));
    page.set_request(&json!({ "path": "notes.comp.md", "files": { "tide.csv": "level\n2\n" } }));
    assert_eq!(
        next_event(&mut first),
        ("reload".to_owned(), json!({})),
        "once, when it changed"
    );
    let mut late = listen(port, &path);
    assert_eq!(next_event(&mut late).1["text"], "# Harbour notes\n");
}
