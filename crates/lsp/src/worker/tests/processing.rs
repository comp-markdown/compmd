//! A document processed as it opens and at each edit, with the project's configuration and packs as they are.

use lsp_types::{Position, Range};

use super::*;

/// A change of the line `line` from `from` to `to` (UTF-16 columns) into `text`.
fn change(line: u32, from: u32, to: u32, text: &str) -> TextDocumentContentChangeEvent {
    TextDocumentContentChangeEvent {
        range: Some(Range {
            start: Position {
                line,
                character: from,
            },
            end: Position {
                line,
                character: to,
            },
        }),
        range_length: None,
        text: text.into(),
    }
}

#[test]
fn a_document_is_processed_when_it_opens_and_at_each_edit() {
    let root = project();
    let (jobs, posted) = worker(&root, "# Notes\n\n:: nowhere[Here]\n");
    assert_eq!(codes(&posted), (Some(1), vec!["F002".to_owned()]));
    jobs.send(Job::Change {
        version: 2,
        changes: vec![change(2, 3, 10, "box")],
    })
    .expect("sent");
    assert_eq!(
        codes(&posted),
        (Some(2), Vec::new()),
        "`:: box[Here]` is core's"
    );
    jobs.send(Job::Change {
        version: 3,
        changes: vec![TextDocumentContentChangeEvent {
            range: None,
            range_length: None,
            text: ":: gone[X]\n".into(),
        }],
    })
    .expect("sent");
    assert_eq!(
        codes(&posted),
        (Some(3), vec!["F002".to_owned()]),
        "the whole text"
    );
    jobs.send(Job::Close).expect("sent");
    assert_eq!(codes(&posted), (None, Vec::new()), "closing clears them");
}

#[test]
fn the_projects_configuration_and_packs_hold_and_a_reload_reads_them_again() {
    let root = project();
    fs::write(root.join("compmd.config.json"), r#"{"fetch": "proxy"}"#).expect("written");
    let (jobs, posted) = worker(&root, "# Notes\n");
    let (_, wrong) = codes(&posted);
    assert_eq!(
        wrong,
        ["compmd.config.json:\n- fetch: `host` or `direct`"],
        "a configuration that's wrong is a diagnostic"
    );
    jobs.send(Job::Change {
        version: 2,
        changes: vec![change(0, 2, 7, "Ideas")],
    })
    .expect("sent");
    assert_eq!(
        codes(&posted).1.len(),
        1,
        "an edit with no processor processes the whole text, and finds it again"
    );
    fs::create_dir_all(root.join("components")).expect("a folder");
    fs::write(
        root.join("components/package.json"),
        r#"{"name": "@site/components", "version": "1.0.0"}"#,
    )
    .expect("written");
    fs::write(root.join("components/index.comp.md"), "---\nmd:\n  export:\n    names: \"*\"\n---\n\n```compmd component=note\n---\nA note.\n```\n")
        .expect("written");
    fs::write(
        root.join("compmd.config.json"),
        r#"{"packs": {"./components": {"ambient": true}}}"#,
    )
    .expect("written");
    jobs.send(Job::Change {
        version: 3,
        changes: vec![TextDocumentContentChangeEvent {
            range: None,
            range_length: None,
            text: ":: note[N]\n".into(),
        }],
    })
    .expect("sent");
    assert_eq!(
        codes(&posted),
        (Some(3), Vec::new()),
        "the ambient folder pack's `note`"
    );
    fs::write(root.join("compmd.config.json"), "{}").expect("written");
    jobs.send(Job::Reload).expect("sent");
    assert_eq!(
        codes(&posted),
        (Some(3), vec!["F002".to_owned()]),
        "without the pack again"
    );
    jobs.send(Job::Close).expect("sent");
}

#[test]
fn a_project_that_allows_any_origin_reaches_every_one() {
    let root = project();
    let text = "---\nmd:\n  data:\n    - from: https://data.example.com/tides.json\n      as: tides\n---\n\n# Tides\n";
    let (jobs, posted) = worker(&root, text);
    assert_eq!(
        codes(&posted).1,
        ["F028"],
        "no origin is allowed by default"
    );
    jobs.send(Job::Close).expect("sent");
    fs::write(root.join("compmd.config.json"), r#"{"origins": "any"}"#).expect("written");
    let (jobs, posted) = worker(&root, text);
    assert_eq!(
        codes(&posted).1,
        ["F026"],
        "allowed, so loaded; the editor fetches nothing"
    );
    jobs.send(Job::Close).expect("sent");
}
