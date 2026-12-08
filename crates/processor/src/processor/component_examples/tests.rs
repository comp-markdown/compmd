use crate::expand;
use crate::parse::TextEdit;
use crate::testing::expanded_beside;

const KIT: &str = "---\nmd:\n  export:\n    names: [tip]\n---\n\n```compmd component=tip\nexamples:\n  - \":: tip[Bring a coat]\"\n---\n**Tip:** {{md.fallback}}\n```\n";

const POST: &str = "---\nmd:\n  import:\n    - from: ./kit.comp.md\n      names: [tip]\n---\n\n```compmd component=note\nexamples:\n  - \":: note[Low tide]\"\n---\n*{{md.fallback}}*\n```\n\n:: tip[Go early]\n\n:: note[Mind the steps]\n\nThe last line.\n";

#[test]
fn a_tool_lists_the_examples_of_the_components_other_documents_define_and_an_edit_lists_them_again()
{
    let options = expand::Options {
        component_examples: true,
        ..expand::Options::default()
    };
    let processor = expanded_beside(POST, &[("kit.comp.md", KIT)], &options);
    let listed: Vec<&String> = processor.expanded().component_examples.keys().collect();
    assert_eq!(listed, ["tip"], "not the document's own `note`");
    let last = POST.find("last").expect("a word");
    let edited = processor.edit(&TextEdit {
        start: last,
        end: last + 4,
        text: "final".into(),
    });
    assert_eq!(edited.splice().from, 0, "the whole document again");
    assert_eq!(edited.expanded().component_examples.len(), 1);
}

#[test]
fn an_example_that_imports_its_own_document_names_its_components_once() {
    let kit = "---\nmd:\n  export:\n    names: [tip]\n---\n\n```compmd component=tip\nexamples:\n  - \"---\\nmd:\\n  import:\\n    - from: ./kit.comp.md\\n      names: [tip]\\n---\\n\\n:: tip[Bring a coat]\"\n---\n**Tip:** {{md.fallback}}\n```\n";
    let options = expand::Options {
        component_examples: true,
        ..expand::Options::default()
    };
    let processor = expanded_beside(POST, &[("kit.comp.md", kit)], &options);
    let tips = &processor.expanded().component_examples["tip"];
    let text = serde_json::to_string(&tips[0].document).expect("a tree");
    assert!(text.contains("**Tip:**") || text.contains("Tip:"), "{text}");
    assert!(text.contains("Bring a coat"), "{text}");
}
