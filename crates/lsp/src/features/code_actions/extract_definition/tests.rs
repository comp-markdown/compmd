use lsp_types::{CodeAction, CodeActionKind};
use serde_json::Value;

use super::super::code_actions;
use super::super::tests::{caret_at, edits};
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

/// `text` with every edit of `action` made, its positions ASCII.
fn edited(text: &str, action: &CodeAction) -> String {
    let offset = |position: lsp_types::Position| {
        text.split_inclusive('\n')
            .take(position.line as usize)
            .map(str::len)
            .sum::<usize>()
            + position.character as usize
    };
    let mut changes = edits(action);
    changes.sort_by_key(|edit| std::cmp::Reverse(offset(edit.range.start)));
    let mut text = text.to_owned();
    for edit in changes {
        text.replace_range(
            offset(edit.range.start)..offset(edit.range.end),
            &edit.new_text,
        );
    }
    text
}

const DOCUMENT: &str = "---\nmd:\n  version: 1\n  import:\n    - from: \"@kit/ui\"\n      names: [badge, chart]\n---\n\n# Notes\n\n```compmd component=card\nparams:\n  title: string\n---\n# {{title}}\n\n:badge[new]{}\n```\n\n::: card {title=\"A\"}\n::: /card\n";

#[test]
fn a_definition_moves_to_a_file_of_its_own_which_the_document_imports() {
    let action = extraction(DOCUMENT, 12).expect("offered");
    assert_eq!(action.title, "Extract `card` into card.comp.md");
    assert_eq!(
        edited(DOCUMENT, &action),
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
}
