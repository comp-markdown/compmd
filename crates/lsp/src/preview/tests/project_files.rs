//! The project's files under `files/`, the event telling the page one it was served changed, and the state files the
//! page writes there in the reader's own project.

use std::fs;
use std::time::Instant;

use serde_json::json;

use super::super::file_watch::SETTLED;
use super::*;

#[test]
fn the_projects_files_are_served_under_files() {
    let project =
        std::env::temp_dir().join(format!("compmd-lsp-preview-files-{}", std::process::id()));
    fs::create_dir_all(project.join("images")).expect("a folder");
    fs::write(project.join("images/the frost.png"), b"png").expect("written");
    let (looks, _) = ScriptedLooks::new();
    let preview = preview_of(None, &project, looks);
    let (port, token) = page_of(&preview);
    let (status, head, body) = get(port, &format!("{token}files/images/the%20frost.png"));
    assert_eq!((status, body.as_str()), (200, "png"));
    assert!(head.contains("image/png"), "{head}");
    for missing in ["files/images/none.png", "files/../secret", "files/images"] {
        assert_eq!(get(port, &format!("{token}{missing}")).0, 404, "{missing}");
    }
    fs::remove_dir_all(project).expect("removed");
}

#[test]
fn the_page_writes_a_state_file_with_put_in_the_readers_own_project_only() {
    let project =
        std::env::temp_dir().join(format!("compmd-lsp-preview-put-{}", std::process::id()));
    fs::create_dir_all(project.join("posts")).expect("a folder");
    let (looks, _) = ScriptedLooks::new();
    let preview = preview_with(None, ProjectFiles::own(&project), looks);
    let (port, token) = page_of(&preview);
    assert!(
        get(port, &token).2.contains("own: true"),
        "the page is told"
    );
    let plan = format!("{token}files/posts/garden%20plan.excalidraw");
    assert_eq!(put(port, &plan, b"{\"v\":1}"), (204, String::new()));
    assert_eq!(
        fs::read(project.join("posts/garden plan.excalidraw")).expect("written"),
        b"{\"v\":1}"
    );
    assert_eq!(get(port, &plan).2, "{\"v\":1}", "served as written");
    let (status, why) = put(port, &format!("{token}files/../out.txt"), b"x");
    assert_eq!(status, 403, "{why}");
    let (status, why) = put(port, &format!("{token}files/posts"), b"x");
    assert_eq!((status, why.as_str()), (403, "a folder is there"));
    let too_large = vec![b'x'; usize::try_from(SAVE_CAP).expect("a size") + 1];
    assert_eq!(put(port, &plan, &too_large).0, 413);
    assert_eq!(put(port, &format!("{token}request.json"), b"x").0, 405);
    assert_eq!(
        ask(port, "DELETE", &plan, Some(&format!("127.0.0.1:{port}"))).0,
        405
    );
    assert_eq!(
        put(port, "/elsewhere/files/posts/x.excalidraw", b"x").0,
        405
    );
    assert_eq!(
        fs::read(project.join("posts/garden plan.excalidraw")).expect("there"),
        b"{\"v\":1}",
        "kept"
    );
    fs::remove_dir_all(project).expect("removed");
}

#[test]
fn a_preview_of_a_document_not_the_readers_own_writes_nothing() {
    let project =
        std::env::temp_dir().join(format!("compmd-lsp-preview-not-own-{}", std::process::id()));
    fs::create_dir_all(&project).expect("a folder");
    let (looks, _) = ScriptedLooks::new();
    let preview = preview_of(None, &project, looks);
    let (port, token) = page_of(&preview);
    assert!(
        get(port, &token).2.contains("own: false"),
        "the page is told"
    );
    let (status, why) = put(port, &format!("{token}files/plan.excalidraw"), b"{}");
    assert_eq!(
        (status, why.as_str()),
        (403, "the document isn't in a folder the editor opened")
    );
    assert!(!project.join("plan.excalidraw").exists());
    fs::remove_dir_all(project).expect("removed");
}

#[test]
fn a_page_is_told_when_a_file_it_was_served_changes() {
    let project =
        std::env::temp_dir().join(format!("compmd-lsp-preview-watch-{}", std::process::id()));
    fs::create_dir_all(project.join("songs")).expect("a folder");
    fs::write(project.join("songs/tune.gp"), b"one").expect("written");
    let (looks, look) = ScriptedLooks::new();
    let preview = preview_of(None, &project, looks);
    let (port, token) = page_of(&preview);
    let mut page = listen(port, &token);
    assert_eq!(get(port, &format!("{token}files/songs/tune.gp")).0, 200);
    fs::write(project.join("songs/tune.gp"), b"three").expect("written");
    let changed = Instant::now();
    look.send(changed).expect("looked");
    look.send(changed + SETTLED).expect("looked once settled");
    assert_eq!(
        next_event(&mut page),
        ("files".to_owned(), json!({ "paths": ["songs/tune.gp"] }))
    );
    fs::remove_dir_all(project).expect("removed");
}
