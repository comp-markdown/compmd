//! What an inlining writes: arguments and defaults as text, and headings under the use's.

use compmd::tree::ParamValue;

use super::super::{expressions, shifted, value_text};
use super::*;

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
    assert_eq!(
        value_text(&ParamValue::Class("wide".into())).as_deref(),
        Some("wide")
    );
}

#[test]
fn a_bodys_expressions_are_read_to_their_closing_parenthesis() {
    let found: Vec<&str> = expressions("::: if {when=(size(items) > 0)}\n:: x {y=(open").collect();
    assert_eq!(found, ["size(items) > 0"], "an unclosed one is none");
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
fn a_fence_of_another_marker_inside_code_doesnt_close_it() {
    assert_eq!(
        shifted("```\n~~~\n# code\n```\n# Title", 1),
        ["```", "~~~", "# code", "```", "## Title"]
    );
}
