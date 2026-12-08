use lsp_types::{CodeAction, CodeActionKind};
use serde_json::Value;

use super::super::code_actions;
use super::super::tests::{applied_all, caret_at};
use super::WRITE_NEW_FILE;
use crate::features::testing::{asking, processed};

/// The extraction offered on line `line` of `text`, if any.
fn extraction(text: &str, line: u32) -> Option<CodeAction> {
    let processor = processed(text);
    asking(text, &processor, &[], |asked| {
        code_actions(caret_at(line, 0), None, asked)
    })
    .into_iter()
    .find(|action| action.kind == Some(CodeActionKind::REFACTOR_EXTRACT))
}

const DOCUMENT: &str = "---\nmd:\n  version: 1\n  import:\n    - from: \"@kit/ui\"\n      names: [badge, chart]\n---\n\n# Notes\n\n```compmd component=card\nparams:\n  title: string\n---\n# {{title}}\n\n:badge[new]{}\n```\n\n::: card {title=\"A\"}\n::: /card\n";

#[test]
fn a_definition_moves_to_a_file_of_its_own_which_the_document_imports() {
    let action = extraction(DOCUMENT, 12).expect("offered");
    assert_eq!(action.title, "Extract `card` into card.comp.md");
    assert_eq!(
        applied_all(DOCUMENT, &action),
        "---\nmd:\n  version: 1\n  import:\n    - from: \"@kit/ui\"\n      names: [badge, chart]\n    - from: \"./card.comp.md\"\n      names: [card]\n---\n\n# Notes\n\n::: card {title=\"A\"}\n::: /card\n"
    );
    let command = action.command.expect("the file written");
    assert_eq!(command.command, WRITE_NEW_FILE);
    let arguments = command.arguments.expect("its arguments");
    assert_eq!(
        arguments[0],
        Value::String("file:///site/card.comp.md".to_owned())
    );
    assert_eq!(
        arguments[1],
        Value::String(
            "---\nmd:\n  version: 1\n  import:\n    - from: \"@kit/ui\"\n      names: [badge]\n  export:\n    names: [card]\n---\n\n```compmd component=card\nparams:\n  title: string\n---\n# {{title}}\n\n:badge[new]{}\n```\n"
                .to_owned()
        ),
        "with the imports its body uses"
    );
}

#[test]
fn only_at_a_compmd_definition() {
    assert!(extraction(DOCUMENT, 8).is_none(), "a heading");
    let host = "```jsx component=chart\nexport default () => null;\n```\n";
    assert!(extraction(host, 1).is_none(), "a host-language definition");
    let flow = "---\nmd: {version: 1}\n---\n\n```compmd component=card\n---\nx\n```\n";
    assert!(extraction(flow, 4).is_none(), "a frontmatter on one line");
    let root = crate::features::testing::project_folder("extract-definition-file");
    let taken = crate::features::testing::asking_in_project(
        &root,
        &[("card.comp.md", "# Taken\n")],
        ("notes.comp.md", "```compmd component=card\n---\nx\n```\n"),
        |asked| {
            code_actions(caret_at(0, 0), None, asked)
                .into_iter()
                .any(|action| action.kind == Some(CodeActionKind::REFACTOR_EXTRACT))
        },
    );
    assert!(!taken, "a file of its name");
}

#[test]
fn the_new_file_takes_an_aliased_name_without_the_fonts_or_an_import_it_doesnt_use() {
    let text = "---\nmd:\n  version: 1\n  import:\n    - from: \"@kit/ui\"\n      names: [{ name: pill, as: badge }]\n      fonts: [serif]\n    - from: \"@kit/notes\"\n      names: [aside]\n---\n\n```compmd component=card\n---\n:badge[new]{}\n```\n";
    let action = extraction(text, 11).expect("offered");
    let arguments = action
        .command
        .and_then(|command| command.arguments)
        .expect("written");
    assert_eq!(
        arguments[1],
        Value::String("---\nmd:\n  version: 1\n  import:\n    - from: \"@kit/ui\"\n      names:\n        - name: pill\n          as: badge\n  export:\n    names: [card]\n---\n\n```compmd component=card\n---\n:badge[new]{}\n```\n".to_owned())
    );
}
