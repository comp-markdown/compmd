//! The project's files under `files/`, and the event telling the page one it was served changed.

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
