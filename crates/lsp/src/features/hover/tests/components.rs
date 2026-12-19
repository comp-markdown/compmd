//! Hovers on code fences' languages, components, their params and their slots.

use lsp_types::{Position, Range};

use super::{hovered, text_at};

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

#[test]
fn a_writable_param_says_the_component_saves_to_its_file() {
    let sketch = "```compmd component=sketch\nparams:\n  src: {type: file, write: true, accept: [.excalidraw]}\n  page: {type: file?, accept: [.excalidraw]}\n---\nA sketch.\n```\n\n";
    let saved = text_at(&format!(
        "{sketch}:: sketch[Plan] {{sr|c=./plan.excalidraw}}\n"
    ));
    assert!(
        saved.contains("the file the component saves to, created by its first save"),
        "{saved}"
    );
    let read = text_at(&format!(
        "{sketch}:: sketch[Plan] {{src=./plan.excalidraw pa|ge=./a.excalidraw}}\n"
    ));
    assert!(!read.contains("saves to"), "{read}");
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
fn a_host_component_without_a_signature_and_one_with_undocumented_slots() {
    let dial = "```jsx component=dial runtime=react@19\nexport default () => null;\n```\n\n";
    let unsigned = text_at(&format!("{dial}:: di|al[Dial]\n"));
    assert!(
        unsigned.starts_with("**`dial`**, a jsx component defined in this document\n\nNo signature: its params go unchecked."),
        "{unsigned}"
    );
    let panel = "```compmd component=panel\nparams:\n  title: string\nslots: [default, aside]\n---\n{{md.slot}}\n```\n\n";
    let slots = text_at(&format!(
        "{panel}::: pan|el {{title=Tides}}\nText.\n::: /panel\n"
    ));
    assert!(slots.contains("\n\nSlots: `default`, `aside`"), "{slots}");
    let required = text_at(&format!(
        "{panel}::: panel {{tit|le=Tides}}\nText.\n::: /panel\n"
    ));
    assert!(required.contains(", required"), "{required}");
}

#[test]
fn a_slot_of_a_component_that_declares_none() {
    let plain = "```compmd component=plain\n---\nPlain.\n```\n\n";
    let slot = text_at(&format!(
        "{plain}::: plain\nA.\n\n:: #foot|er\nB.\n::: /plain\n"
    ));
    assert!(slot.ends_with("which declares none"), "{slot}");
}
