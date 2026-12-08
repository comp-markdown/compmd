//! Where inlining is offered disabled, with why: a body that needs its own scope, or that can't be written in place.

use super::*;

/// Why inlining the use at `line`, `character` of `text` is disabled, if it is.
fn disabled_at(text: &str, line: u32, character: u32) -> Option<String> {
    inlining(text, line, character)
        .and_then(|action| action.disabled)
        .map(|disabled| disabled.reason)
}

#[test]
fn offered_disabled_where_the_body_needs_its_scope() {
    let toned = "```compmd component=toned\nparams:\n  tone: string\n---\n::: if {when=(tone == \"warn\")}\nCareful.\n::: /if\n```\n\n";
    assert_eq!(
        disabled_at(&format!("{toned}:: toned[x] {{tone=warn}}\n"), 9, 0),
        Some("its body uses a param in an expression".to_owned())
    );
    let badge = "```compmd component=badge\nparams:\n  count: number\n---\n{{count}}\n```\n\n";
    assert_eq!(
        disabled_at(&format!("{badge}:: badge[x] {{count=(1 + 2)}}\n"), 7, 0),
        Some("an argument is an expression, which its body would read in another scope".to_owned())
    );
    assert!(
        inlining("::: box\nText.\n::: /box\n", 0, 0).is_none(),
        "a built-in"
    );
    let slots = "```compmd component=either\nslots: [default, other]\n---\n::: if {when=(md.slots.other)}\n{{md.slot.other}}\n::: /if\n```\n\n";
    assert_eq!(
        disabled_at(&format!("{slots}::: either\nText.\n::: /either\n"), 8, 0),
        Some("its body reads `md.slots`, which only an invocation has".to_owned())
    );
    let nested =
        "````compmd component=outer\n---\n```compmd component=inner\n---\nInner.\n```\n````\n\n";
    assert_eq!(
        disabled_at(&format!("{nested}:: outer[x]\n"), 8, 0),
        Some("its body has definitions of its own".to_owned())
    );
}

#[test]
fn an_imported_body_that_reads_its_own_document_is_refused() {
    let root = crate::features::testing::project_folder("inline-own-document");
    let kit = "---\nmd:\n  version: 1\n  export:\n    names: [stamp]\n---\n\n```compmd component=stamp\n---\nFrom {{md.doc.title}}.\n```\n";
    let text = "---\nmd:\n  version: 1\n  import:\n    - from: ./kit.comp.md\n      names: [stamp]\n---\n\n:: stamp[x]\n";
    let reason = crate::features::testing::asking_in_project(
        &root,
        &[("kit.comp.md", kit)],
        ("notes.comp.md", text),
        |asked| {
            let at = Position::new(8, 0);
            code_actions(Range::new(at, at), None, asked)
                .into_iter()
                .find(|action| action.kind == Some(CodeActionKind::REFACTOR_INLINE))
                .and_then(|action| action.disabled)
                .map(|disabled| disabled.reason)
        },
    );
    assert_eq!(
        reason,
        Some("its body reads its own document (`md.doc`)".to_owned())
    );
}

#[test]
fn an_inline_use_needs_a_body_of_one_paragraph_and_no_box() {
    let reason = |text: &str, character: u32| {
        let line = u32::try_from(text.matches('\n').count() - 1).expect("a line");
        disabled_at(text, line, character)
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
