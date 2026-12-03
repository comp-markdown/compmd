use lsp_types::{CodeAction, CodeActionKind, Position, Range};
use serde_json::Value;

use super::super::code_actions;
use super::super::tests::applied_all;
use crate::features::testing::{asking, processed};

/// The inlining offered at `line` and `character` of `text`, if any.
fn inlining(text: &str, line: u32, character: u32) -> Option<CodeAction> {
    let processor = processed(text);
    let at = Position::new(line, character);
    asking(text, &processor, &[], |asked| {
        code_actions(Range::new(at, at), None, asked)
    })
    .into_iter()
    .find(|action| action.kind == Some(CodeActionKind::REFACTOR_INLINE))
}

/// The expanded tree of `text`, without places and origins.
fn expanded(text: &str) -> Value {
    fn without_places(value: &mut Value) {
        match value {
            Value::Object(object) => {
                object.retain(|key, _| !matches!(key.as_str(), "position" | "origin"));
                object.values_mut().for_each(without_places);
            }
            Value::Array(items) => items.iter_mut().for_each(without_places),
            _ => {}
        }
    }
    let mut tree = serde_json::to_value(processed(text).expanded()).expect("JSON");
    without_places(&mut tree);
    tree
}

/// `tree` with each `box` without params replaced by its children.
fn without_empty_boxes(tree: Value) -> Value {
    let unwrapped = |children: &Vec<Value>| -> Vec<Value> {
        children
            .iter()
            .cloned()
            .map(without_empty_boxes)
            .flat_map(|child| {
                let empty_box = child["type"] == "componentContainer"
                    && child["name"] == "box"
                    && child["params"] == Value::Array(Vec::new());
                if empty_box {
                    child["children"].as_array().cloned().unwrap_or_default()
                } else {
                    vec![child]
                }
            })
            .collect()
    };
    match tree {
        Value::Object(mut object) => {
            if let Some(Value::Array(children)) = object.get("children") {
                let children = unwrapped(children);
                object.insert("children".into(), Value::Array(children));
            }
            Value::Object(object)
        }
        other => other,
    }
}

/// `text` with the use at `line`, `character` inlined.
fn inlined(text: &str, line: u32, character: u32) -> String {
    let action = inlining(text, line, character)
        .unwrap_or_else(|| panic!("offered at {line}:{character} of {text:?}"));
    assert_eq!(action.disabled, None, "{text:?}");
    applied_all(text, &action)
}

const CARD: &str = "```compmd component=card\nparams:\n  title: string\n  tone: info | warn = info\nslots: [default, footer]\n---\n# {{title}}\n\n{{md.slot}}\n\nTone: {{tone}}.\n\n{{md.slot.footer}}\n```\n\n";

#[test]
fn a_container_becomes_its_body_with_its_arguments_slots_and_defaults() {
    let before = format!(
        "{CARD}## Notes\n\n::: card {{title=\"Tides\"}}\nHigh at six.\n\n:: #footer\nSee the table.\n::: /card\n"
    );
    let after = inlined(&before, 17, 0);
    assert_eq!(
        expanded(&after),
        without_empty_boxes(expanded(&before)),
        "the same expanded tree, but for the box an invocation always is (spec §7.2)"
    );
    assert_eq!(
        after.strip_prefix(CARD).expect("the definition kept"),
        "## Notes\n\n### Tides\n\nHigh at six.\n\nTone: info.\n\nSee the table.\n"
    );
}

#[test]
fn a_leaf_with_its_fallback_and_an_inline_use_with_its_paragraph() {
    let badge = "```compmd component=badge\nparams:\n  count: number = 0\n---\n{{md.fallback}} ({{count}})\n```\n\n";
    let leaf = inlined(&format!("{badge}:: badge[New] {{count=3}}\n"), 7, 0);
    assert_eq!(leaf.strip_prefix(badge).expect("kept"), "New (3)\n");
    let inline = inlined(
        &format!("{badge}Mail :badge[unread]{{count=2}} today.\n"),
        7,
        7,
    );
    assert_eq!(
        inline.strip_prefix(badge).expect("kept"),
        "Mail unread (2) today.\n"
    );
    assert_eq!(
        expanded(&inline),
        expanded(&format!("{badge}Mail unread (2) today.\n"))
    );
}

#[test]
fn a_box_with_the_fences_params_then_the_uses() {
    let note = "```compmd component=note {padding=s}\n---\n{{md.slot}}\n```\n\n";
    assert_eq!(
        inlined(
            &format!("{note}::: note {{.wide}}\nText.\n::: /note\n"),
            5,
            0
        )
        .strip_prefix(note)
        .expect("kept"),
        "::: box {padding=s .wide}\nText.\n::: /box\n"
    );
}

#[test]
fn a_component_imported_from_a_comp_md_file_under_its_local_name() {
    let root = crate::features::testing::project_folder("inline-imported");
    let kit = "---\nmd:\n  version: 1\n  export:\n    names: [{ name: card, as: panel }]\n---\n\n```compmd component=card\n---\n**{{md.slot}}**\n```\n";
    let text = "---\nmd:\n  version: 1\n  import:\n    - from: ./kit.comp.md\n      names: [{ name: panel, as: promo }]\n---\n\n::: promo\nBig news.\n::: /promo\n";
    let action = crate::features::testing::asking_in_project(
        &root,
        &[("kit.comp.md", kit)],
        ("notes.comp.md", text),
        |asked| {
            let at = Position::new(8, 0);
            code_actions(Range::new(at, at), None, asked)
                .into_iter()
                .find(|action| action.kind == Some(CodeActionKind::REFACTOR_INLINE))
        },
    )
    .expect("offered");
    assert!(applied_all(text, &action).ends_with("\n\n**Big news.**\n"));
}

#[test]
fn offered_disabled_where_the_body_needs_its_scope() {
    let toned = "```compmd component=toned\nparams:\n  tone: string\n---\n::: if {when=(tone == \"warn\")}\nCareful.\n::: /if\n```\n\n";
    let disabled = |text: &str, line: u32| {
        inlining(text, line, 0)
            .and_then(|action| action.disabled)
            .map(|disabled| disabled.reason)
    };
    assert_eq!(
        disabled(&format!("{toned}:: toned[x] {{tone=warn}}\n"), 9),
        Some("its body uses a param in an expression".to_owned())
    );
    let badge = "```compmd component=badge\nparams:\n  count: number\n---\n{{count}}\n```\n\n";
    assert_eq!(
        disabled(&format!("{badge}:: badge[x] {{count=(1 + 2)}}\n"), 7),
        Some("an argument is an expression, which its body would read in another scope".to_owned())
    );
    assert!(
        inlining("::: box\nText.\n::: /box\n", 0, 0).is_none(),
        "a built-in"
    );
    let slots = "```compmd component=either\nslots: [default, other]\n---\n::: if {when=(md.slots.other)}\n{{md.slot.other}}\n::: /if\n```\n\n";
    assert_eq!(
        disabled(&format!("{slots}::: either\nText.\n::: /either\n"), 8),
        Some("its body reads `md.slots`, which only an invocation has".to_owned())
    );
}

#[test]
fn an_inline_use_needs_a_body_of_one_paragraph_and_no_box() {
    let reason = |text: &str, character: u32| {
        let line = u32::try_from(text.matches('\n').count() - 1).expect("a line");
        inlining(text, line, character)
            .and_then(|action| action.disabled)
            .map(|disabled| disabled.reason)
    };
    let boxed =
        "```compmd component=pill {padding=s}\n---\n{{md.fallback}}\n```\n\nA :pill[new]{} one.\n";
    assert_eq!(
        reason(boxed, 3),
        Some(
            "an inline use with params for its box can't be written without its component"
                .to_owned()
        )
    );
    let long = "```compmd component=long\n---\nOne.\n\nTwo.\n```\n\nA :long[x]{} one.\n";
    assert_eq!(
        reason(long, 3),
        Some("its body isn't one paragraph".to_owned())
    );
}

#[test]
fn what_an_argument_or_a_default_writes() {
    let shown = "```compmd component=shown\nparams:\n  label: string\n  open: boolean = false\n  meta:\n    type: object\n    default: {a: 1}\n  name:\n    type: string\n    default: Ann\n---\n{{label}} {{open}} {{meta}} {{name}} {{ md.doc.title }} {{unclosed\n```\n\n";
    let after = inlined(
        &format!("{shown}:: shown[x] {{label=\"Hi {{{{md.doc.title}}}}\" open}}\n"),
        14,
        0,
    );
    assert!(
        after.ends_with("\nHi {{md.doc.title}} true {\"a\":1} Ann {{ md.doc.title }} {{unclosed\n"),
        "{after}"
    );
}

#[test]
fn headings_under_the_uses_slot_content_as_written_and_absolute_ones_kept() {
    let section = "````compmd component=section\nslots: [default]\n---\n# Part\n\n```md\n# not a heading\n```\n\n{{md.slot}}\n````\n\n";
    let after = inlined(
        &format!("{section}## Notes\n\n::: section\n# Mine\n\n- a\n- b\n::: /section\n"),
        14,
        0,
    );
    assert!(
        after.ends_with(
            "## Notes\n\n### Part\n\n```md\n# not a heading\n```\n\n# Mine\n\n- a\n- b\n"
        ),
        "{after}"
    );
    let title = "```compmd component=title\nheadings: absolute\n---\n# Title\n```\n\n";
    assert!(
        inlined(&format!("{title}## Notes\n\n:: title[x]\n"), 8, 0)
            .ends_with("## Notes\n\n# Title\n")
    );
}

#[test]
fn a_leaf_without_a_fallback_and_an_import_by_its_own_name() {
    let empty = "```compmd component=empty\n---\n[{{md.fallback}}]\n```\n\n";
    assert!(inlined(&format!("{empty}:: empty\n"), 5, 0).ends_with("\n[]\n"));
    let root = crate::features::testing::project_folder("inline-plain-import");
    let kit = "---\nmd:\n  version: 1\n  export:\n    names: [card]\n---\n\n```compmd component=card\n---\n_{{md.slot}}_\n```\n";
    let text = "---\nmd:\n  version: 1\n  import:\n    - from: \"@kit/ui\"\n      names: [badge]\n    - from: ./kit.comp.md\n      names: [card]\n---\n\n::: card\nNews.\n::: /card\n";
    let action = crate::features::testing::asking_in_project(
        &root,
        &[("kit.comp.md", kit)],
        ("notes.comp.md", text),
        |asked| {
            let at = Position::new(10, 0);
            code_actions(Range::new(at, at), None, asked)
                .into_iter()
                .find(|action| action.kind == Some(CodeActionKind::REFACTOR_INLINE))
        },
    )
    .expect("offered");
    assert!(applied_all(text, &action).ends_with("\n\n_News._\n"));
}
