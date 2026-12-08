//! The document as the page gets it: `request.json` once given, and the events for each change and new request.

use serde_json::json;

use super::*;

#[test]
fn the_request_is_served_once_given() {
    let preview = preview(None);
    let (port, token) = page_of(&preview);
    let path = format!("{token}request.json");
    assert_eq!(get(port, &path).0, 503, "not yet");
    preview.set_request(&json!({ "path": "notes.comp.md", "files": {} }));
    let (status, head, body) = get(port, &path);
    assert_eq!(status, 200);
    assert!(head.contains("application/json"), "{head}");
    assert_eq!(
        serde_json::from_str::<Value>(&body).expect("JSON")["path"],
        "notes.comp.md"
    );
}

#[test]
fn each_change_and_a_new_request_are_events_and_a_new_page_gets_the_last_change() {
    let preview = preview(None);
    let (port, token) = page_of(&preview);
    let mut first = listen(port, &token);
    preview.change("# Harbour notes\n", 1);
    assert_eq!(
        next_event(&mut first),
        (
            "change".to_owned(),
            json!({ "text": "# Harbour notes\n", "line": 1 })
        )
    );
    preview.set_request(&json!({ "path": "notes.comp.md" }));
    preview.set_request(&json!({ "path": "notes.comp.md" }));
    preview.set_request(&json!({ "path": "notes.comp.md", "files": { "tide.csv": "level\n2\n" } }));
    assert_eq!(
        next_event(&mut first),
        ("reload".to_owned(), json!({})),
        "once, when it changed"
    );
    let mut late = listen(port, &token);
    assert_eq!(next_event(&mut late).1["text"], "# Harbour notes\n");
}
