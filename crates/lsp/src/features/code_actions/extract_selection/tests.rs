use lsp_types::{CodeAction, Position, Range};
use serde_json::{Value, json};

use super::super::code_actions;
use super::super::tests::applied_all;
use super::RENAME_AT;
use crate::features::RequestContext;
use crate::features::testing::{asking, processed};

/// The extractions of the selection from `start` to `end` (line, character) of `text`, by their titles; asked as VS
/// Code asks when `vs_code`.
fn extractions(text: &str, start: (u32, u32), end: (u32, u32), vs_code: bool) -> Vec<CodeAction> {
    let processor = processed(text);
    let range = Range::new(Position::new(start.0, start.1), Position::new(end.0, end.1));
    asking(text, &processor, &[], |asked| {
        let asked = RequestContext {
            editor_renames: vs_code,
            ..*asked
        };
        code_actions(range, None, &asked)
    })
    .into_iter()
    .filter(|action| action.title.starts_with("Extract into"))
    .collect()
}

/// `text` with the selection from `start` to `end` extracted into the document, which processes with no more
/// diagnostics than before.
fn extracted(text: &str, start: (u32, u32), end: (u32, u32)) -> String {
    let actions = extractions(text, start, end, false);
    let action = actions
        .iter()
        .find(|action| action.title == "Extract into `myComponent`")
        .unwrap_or_else(|| panic!("offered at {start:?}–{end:?} of {text:?}"));
    let after = applied_all(text, action);
    assert!(
        processed(&after).diagnostics().len() <= processed(text).diagnostics().len(),
        "no new diagnostic in {after:?}: {:?}",
        processed(&after).diagnostics()
    );
    after
}

#[test]
fn whole_blocks_become_a_definition_and_a_leaf_with_their_first_sentence() {
    assert_eq!(
        extracted(
            "# Notes\n\nThe tide turns at six. Then the boats.\n\n- one\n- two\n\nAfter.\n",
            (2, 0),
            (6, 0)
        ),
        "```compmd component=myComponent\nslots: []\n---\nThe tide turns at six. Then the boats.\n\n- one\n- two\n```\n\n# Notes\n\n:: myComponent[The tide turns at six.]\n\nAfter.\n"
    );
}

#[test]
fn text_in_a_line_becomes_an_inline_use() {
    assert_eq!(
        extracted("Some text with a phrase in it.\n", (0, 15), (0, 23)),
        "```compmd component=myComponent\nslots: []\n---\na phrase\n```\n\nSome text with :myComponent[a phrase] in it.\n"
    );
}

#[test]
fn the_definition_goes_after_the_last_one_or_where_the_selection_starts() {
    let card = "```compmd component=card\n---\n{{md.slot}}\n```\n";
    assert_eq!(
        extracted(&format!("{card}\nFirst.\n\nSecond.\n"), (7, 0), (7, 7)),
        format!(
            "{card}\n```compmd component=myComponent\nslots: []\n---\nSecond.\n```\n\nFirst.\n\n:: myComponent[Second.]\n"
        )
    );
    assert_eq!(
        extracted("First.\n\nSecond.\n", (0, 0), (1, 0)),
        "```compmd component=myComponent\nslots: []\n---\nFirst.\n```\n\n:: myComponent[First.]\n\nSecond.\n"
    );
}

#[test]
fn a_fence_in_the_selection_gets_a_longer_one_around_it() {
    let after = extracted("```sh\nls\n```\n", (0, 0), (3, 0));
    assert!(
        after.starts_with("````compmd component=myComponent\n"),
        "{after}"
    );
}

#[test]
fn into_a_file_of_its_own_written_by_the_server() {
    let actions = extractions("# Notes\n\nA paragraph.\n", (2, 0), (2, 12), false);
    let file = actions
        .iter()
        .find(|action| action.title == "Extract into myComponent.comp.md")
        .expect("offered");
    assert_eq!(
        applied_all("# Notes\n\nA paragraph.\n", file),
        "---\nmd:\n  import:\n    - from: \"./myComponent.comp.md\"\n      names: [myComponent]\n---\n\n# Notes\n\n:: myComponent[A paragraph.]\n"
    );
    let arguments = file
        .command
        .as_ref()
        .and_then(|command| command.arguments.clone())
        .expect("written");
    assert_eq!(
        arguments[1],
        json!(
            "---\nmd:\n  version: 1\n  export:\n    names: [myComponent]\n---\n\n```compmd component=myComponent\nslots: []\n---\nA paragraph.\n```\n"
        )
    );
}

#[test]
fn vs_code_renames_the_new_name_at_once() {
    let actions = extractions("# Notes\n\nA paragraph.\n", (2, 0), (2, 12), true);
    let command = actions[0].command.as_ref().expect("a rename");
    assert_eq!(command.command, RENAME_AT);
    let arguments = command.arguments.as_ref().expect("its place");
    assert_eq!(
        arguments[0],
        Value::String("file:///site/a.comp.md".to_owned())
    );
    // Below the definition's five lines and a blank one, after `:: `.
    assert_eq!(arguments[1], json!({ "line": 8, "character": 3 }));
    let plain = extractions("# Notes\n\nA paragraph.\n", (2, 0), (2, 12), false);
    assert_eq!(plain[0].command, None, "another editor renames by hand");
    // A definition placed below the use leaves its line where it is.
    let below = extractions(
        "A paragraph.\n\n```compmd component=card\n---\n{{md.slot}}\n```\n",
        (0, 0),
        (0, 12),
        true,
    );
    let arguments = below[0]
        .command
        .as_ref()
        .and_then(|command| command.arguments.clone())
        .expect("its place");
    assert_eq!(arguments[1], json!({ "line": 0, "character": 3 }));
}

#[test]
fn a_file_of_that_name_or_a_frontmatter_on_one_line_leaves_only_the_document() {
    let root = crate::features::testing::project_folder("extract-selection-file");
    let titles = crate::features::testing::asking_in_project(
        &root,
        &[("myComponent.comp.md", "# Taken\n")],
        ("notes.comp.md", "# Notes\n\nA paragraph.\n"),
        |asked| {
            let range = Range::new(Position::new(2, 0), Position::new(2, 12));
            code_actions(range, None, asked)
                .into_iter()
                .filter(|action| action.title.starts_with("Extract into"))
                .map(|action| action.title)
                .collect::<Vec<_>>()
        },
    );
    assert_eq!(titles, ["Extract into `myComponent`"]);
    let flow = extractions(
        "---\nmd: {version: 1}\n---\n\nA paragraph.\n",
        (4, 0),
        (4, 12),
        false,
    );
    let titles: Vec<&str> = flow.iter().map(|action| action.title.as_str()).collect();
    assert_eq!(titles, ["Extract into `myComponent`"]);
}

#[test]
fn a_selection_of_the_documents_data_is_offered_disabled() {
    let actions = extractions("# {{md.doc.title}}\n\nText.\n", (0, 0), (0, 18), false);
    assert!(actions[0].disabled.is_some(), "{actions:?}");
}

#[test]
fn not_offered_for_part_of_several_lines_or_a_definition() {
    let titles = |text: &str, start, end| -> Vec<String> {
        extractions(text, start, end, false)
            .into_iter()
            .map(|action| action.title)
            .collect()
    };
    let none: [String; 0] = [];
    assert_eq!(titles("One line.\nAnother.\n", (0, 3), (1, 3)), none);
    let card = "```compmd component=card\n---\n{{md.slot}}\n```\n";
    assert_eq!(titles(card, (0, 0), (4, 0)), none);
    assert_eq!(titles("Text.\n", (0, 2), (0, 2)), none, "nothing selected");
    assert_eq!(
        titles("```sh\nls -la\n```\n", (1, 0), (1, 2)),
        none,
        "text in code"
    );
}
