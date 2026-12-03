use lsp_types::{HoverContents, Position, Range};

use super::*;
use crate::features::testing::{caret, processed};

/// The hover's text at the caret `|` of `marked`, and its range; `None` where there is none.
fn hovered(marked: &str) -> Option<(String, Range)> {
    let (text, at) = caret(marked);
    let hint = processed(&text).hint_at(at)?;
    let found = hover(&hint, &text, Encoding::Utf16)?;
    let HoverContents::Markup(markup) = found.contents else {
        panic!("Markdown");
    };
    Some((markup.value, found.range.expect("a range")))
}

/// The hover's text at the caret of `marked`.
fn text_at(marked: &str) -> String {
    hovered(marked).map(|(text, _)| text).unwrap_or_default()
}

#[test]
fn a_fences_language_is_its_renderer_or_shows_as_code() {
    let shout = "```compmd component=shout\nrenders: [yell]\n---\n{{code}}\n```\n\n";
    let rendered = text_at(&format!("{shout}```ye|ll\nhi\n```\n"));
    assert!(rendered.starts_with("**`shout`**"), "{rendered}");
    assert_eq!(
        text_at("```s|h\nls\n```\n"),
        "No renderer here renders `sh`: the block shows as code"
    );
    assert_eq!(
        text_at("```|\nls\n```\n"),
        "A code block's language selects the code renderer that draws it"
    );
}

#[test]
fn a_components_name_its_params_and_its_slots() {
    let (component, range) =
        hovered("::: bo|x {border=subtle}\nText.\n::: /box\n").expect("a hover");
    assert!(component.starts_with("**`box`**"), "{component}");
    assert!(
        component.contains("Params:\n- `"),
        "its signature: {component}"
    );
    assert_eq!(
        range,
        Range {
            start: Position {
                line: 0,
                character: 4
            },
            end: Position {
                line: 0,
                character: 7
            }
        }
    );
    assert!(text_at("::: box {bor|der=subtle}\n::: /box\n").starts_with("On `box`: `border`: "));
    assert!(
        text_at("::: box {border=subtle |}\n::: /box\n")
            .starts_with("The params `box` takes:\n- `")
    );
    let slot = text_at("::: box\nA.\n\n:: #foo|ter\nB.\n::: /box\n");
    assert!(
        slot.starts_with("**`footer`**, a slot of `box`, which declares"),
        "{slot}"
    );
}

/// A card documented in its signature: its `doc`, a slot's, and two examples, one with backticks in it. (No `|` in
/// it, which marks the caret.)
const DOCUMENTED: &str = "```compmd component=card\ndoc: A box for one thing, such as a recipe.\nslots:\n  default:\n    doc: The card's text.\n  footer: {}\nexamples:\n  - \"::: card\\nThe harbour at dusk.\\n::: /card\\n\"\n  - \"::: card\\nA fence: ```\\n::: /card\"\n---\n{{md.slot}}\n```\n\n";

#[test]
fn a_documented_component_shows_its_doc_its_slots_docs_and_its_examples() {
    let hovered = text_at(&format!("{DOCUMENTED}::: ca|rd\nText.\n::: /card\n"));
    assert!(
        hovered.contains("defined in this document\n\nA box for one thing, such as a recipe."),
        "the doc, under the first line: {hovered}"
    );
    assert!(
        hovered.contains("Slots:\n- `default`: The card's text.\n- `footer`"),
        "each slot, with its doc: {hovered}"
    );
    assert!(
        hovered.contains("Example 1:\n\n```compmd\n::: card\nThe harbour at dusk.\n::: /card\n```"),
        "{hovered}"
    );
    assert!(
        hovered.contains("Example 2:\n\n````compmd\n::: card\nA fence: ```\n::: /card\n````"),
        "a fence longer than the backticks in the example: {hovered}"
    );
    let slot = text_at(&format!(
        "{DOCUMENTED}::: card\nA.\n\n:: #defau|lt\nB.\n::: /card\n"
    ));
    assert!(slot.ends_with("\n\nThe card's text."), "{slot}");
    let undocumented = text_at(&format!(
        "{DOCUMENTED}::: card\nA.\n\n:: #foot|er\nB.\n::: /card\n"
    ));
    assert!(
        undocumented.ends_with("declares `default`, `footer`"),
        "{undocumented}"
    );
}

#[test]
fn a_name_that_stands_for_nothing_with_its_diagnostic() {
    let unknown = text_at(":: nop|e[A]\n");
    assert!(
        unknown.starts_with("**`nope`** stands for no component here"),
        "{unknown}"
    );
    assert!(
        unknown.contains("---\n\n**F002**"),
        "the diagnostic: {unknown}"
    );
}

#[test]
fn operators_and_literals_in_an_expression() {
    let (member, range) =
        hovered("::: if {when=(\"a\" i|n [\"a\"])}\nYes.\n::: /if\n").expect("a hover");
    assert!(
        member.starts_with("**`in`**\n\n```cel\na in b\n```"),
        "{member}"
    );
    assert!(
        member.contains("`\"b\" in [\"a\", \"b\"]` gives `true`"),
        "{member}"
    );
    assert_eq!((range.start.character, range.end.character), (18, 20));
    let optional = text_at("::: box {padding=(md.doc|.?a.orValue(1))}\n::: /box\n");
    assert!(optional.starts_with("**`.?`**"), "{optional}");
    let raw = text_at("::: box {class=(r\"\\d|+\")}\n::: /box\n");
    assert!(raw.starts_with("**`raw string`**"), "{raw}");
}

#[test]
fn paths_functions_frontmatter_keys_and_types() {
    let path = text_at("Hello {{ md.do|c.title }}.\n");
    assert!(path.starts_with("`md.doc`"), "{path}");
    let function = text_at("::: box {padding=(md.numb|er(1))}\n::: /box\n");
    assert!(
        function.starts_with("**`md.number`**\n\n```cel\n"),
        "{function}"
    );
    assert!(function.contains("(spec §8.2)"), "{function}");
    let nothing = text_at("::: box {padding=(md.nop|e(1))}\n::: /box\n");
    assert!(
        nothing.starts_with("**`md.nope`** is no function"),
        "{nothing}"
    );
    assert!(text_at("---\nmd:\n  la|ng: en\n---\n").starts_with("`md.lang`: "));
    assert!(text_at("---\nmd:\n  inputs:\n    n: num|ber\n---\n").starts_with("**`number`**: "));
    assert!(
        text_at("---\nmd:\n  inputs:\n    n: numbr|\n---\n").starts_with("**`numbr`** is no type")
    );
}

#[test]
fn prose_has_no_hover() {
    assert_eq!(hovered("Just te|xt.\n"), None);
}
