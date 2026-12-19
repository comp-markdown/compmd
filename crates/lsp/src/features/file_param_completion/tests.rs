use lsp_types::{CompletionItem, CompletionTextEdit};

use super::super::completion::completions;
use crate::features::testing::{asking_in_project, caret, project_folder};

/// `tab`, whose `src` takes tabs and `any` any file, whose `page` is a page, and whose `marks` is a tab it saves to.
const TAB: &str = "```compmd component=tab\nparams:\n  src:\n    type: file\n    accept: [.gp5, application/vnd.recordare.musicxml+xml]\n  any: file?\n  page: url?\n  marks: {type: file?, write: true, accept: [.gp5]}\n---\nThe tab.\n```\n\n";

/// The completions at the caret `|` of `marked`, the document `songs/index.comp.md` of a folder with tabs, a score,
/// notes and files outside it.
fn completed(name: &str, marked: &str) -> Vec<CompletionItem> {
    let (text, at) = caret(&format!("{TAB}{marked}"));
    asking_in_project(
        &project_folder(name),
        &[
            ("songs/intro.gp5", "tab"),
            ("songs/live/{encore}.gp5", "tab"),
            ("songs/solo.musicxml", "<score/>"),
            ("songs/notes.txt", "notes"),
            ("songs/.draft.gp5", "hidden"),
            ("songs/node_modules/x/a.gp5", "a package's"),
            ("elsewhere.gp5", "outside the folder"),
        ],
        ("songs/index.comp.md", &text),
        |asked| {
            let hint = asked.processor.and_then(|processor| processor.hint_at(at));
            hint.map(|hint| completions(&hint, asked))
                .unwrap_or_default()
        },
    )
}

/// Each file completion's text, sorted, and the columns its edit replaces.
fn files(items: &[CompletionItem]) -> Vec<(String, u32, u32)> {
    let mut files: Vec<(String, u32, u32)> = items
        .iter()
        .filter(|item| item.kind == Some(lsp_types::CompletionItemKind::FILE))
        .map(|item| {
            let Some(CompletionTextEdit::Edit(edit)) = &item.text_edit else {
                panic!("an edit");
            };
            (
                edit.new_text.clone(),
                edit.range.start.character,
                edit.range.end.character,
            )
        })
        .collect();
    files.sort();
    files
}

#[test]
fn a_file_params_value_is_offered_the_files_under_the_documents_folder_it_accepts() {
    assert_eq!(
        files(&completed("accepted", ":: tab[] {src=./in|}\n")),
        [
            ("./intro.gp5".into(), 14, 18),
            ("./live/%7Bencore%7D.gp5".into(), 14, 18),
            ("./solo.musicxml".into(), 14, 18),
        ],
        "by extension and by media type, hidden files, packages and the folder's parents left out"
    );
}

#[test]
fn a_file_param_without_accept_is_offered_every_file_but_the_document() {
    let names: Vec<String> = files(&completed("any", ":: tab[] {any=|}\n"))
        .into_iter()
        .map(|(name, ..)| name)
        .collect();
    assert_eq!(
        names,
        [
            "./intro.gp5",
            "./live/%7Bencore%7D.gp5",
            "./notes.txt",
            "./solo.musicxml"
        ]
    );
}

#[test]
fn a_writable_params_files_say_the_component_saves_to_them() {
    let details = |marked: &str| -> Vec<Option<String>> {
        completed("saved", marked)
            .into_iter()
            .filter(|item| item.kind == Some(lsp_types::CompletionItemKind::FILE))
            .map(|item| item.detail)
            .collect()
    };
    let saved = details(":: tab[] {marks=|}\n");
    assert_eq!(saved.len(), 2, "the tabs only");
    assert!(
        saved
            .iter()
            .all(|detail| detail.as_deref() == Some("the component saves to this file"))
    );
    assert!(details(":: tab[] {src=|}\n").iter().all(Option::is_none));
}

#[test]
fn a_page_or_a_key_is_offered_no_files() {
    assert_eq!(files(&completed("page", ":: tab[] {page=|}\n")), []);
    assert_eq!(files(&completed("key", ":: tab[] {sr|c=x}\n")), []);
}
