use lsp_types::{CompletionItemKind, CompletionTextEdit, Documentation};

use super::*;
use crate::features::testing::{asking, caret, processed};
use crate::pack_components::PackComponent;

/// The completions at the caret `|` of `marked`, the project's packs exporting `components`.
fn completed_with(marked: &str, components: &[PackComponent]) -> Vec<CompletionItem> {
    let (text, at) = caret(marked);
    let processor = processed(&text);
    let Some(hint) = processor.hint_at(at) else {
        return Vec::new();
    };
    asking(&text, &processor, components, |asked| {
        completions(&hint, asked)
    })
}

/// The completions at the caret `|` of `marked`.
fn completed(marked: &str) -> Vec<CompletionItem> {
    completed_with(marked, &[])
}

/// The completion labelled `label` at the caret of `marked`.
fn item(marked: &str, label: &str) -> CompletionItem {
    completed(marked)
        .into_iter()
        .find(|item| item.label == label)
        .unwrap_or_else(|| panic!("`{label}` at {marked:?}"))
}

fn documentation(item: &CompletionItem) -> String {
    match &item.documentation {
        Some(Documentation::MarkupContent(markup)) => markup.value.clone(),
        _ => String::new(),
    }
}

#[test]
fn a_component_name_replaces_what_is_written() {
    let card = item("::: bo|\n", "box");
    assert_eq!(card.kind, Some(CompletionItemKind::CLASS));
    let Some(CompletionTextEdit::Edit(edit)) = card.text_edit else {
        panic!("an edit");
    };
    assert_eq!(
        (
            edit.range.start.character,
            edit.range.end.character,
            edit.new_text.as_str()
        ),
        (4, 6, "box")
    );
}

#[test]
fn a_documented_component_and_its_slots_have_their_docs() {
    let card = "```compmd component=card\ndoc: A box for one thing.\nslots:\n  default: {}\n  footer:\n    doc: A line under the text.\n---\n{{md.slot}}\n```\n\n";
    assert_eq!(
        documentation(&item(&format!("{card}::: ca|\n"), "card")),
        "A box for one thing."
    );
    assert!(
        documentation(&item("::: bo|\n", "box")).starts_with("A box around blocks"),
        "a built-in, documented by `@compmd/core`"
    );
    let plain = "```compmd component=plain\n---\nP.\n```\n\n";
    assert_eq!(
        documentation(&item(&format!("{plain}::: pla|\n"), "plain")),
        ""
    );
    let slot = item(
        &format!("{card}::: card\nA.\n\n:: #fo|\n::: /card\n"),
        "footer",
    );
    assert_eq!(slot.kind, Some(CompletionItemKind::FIELD));
    assert_eq!(documentation(&slot), "A line under the text.");
}

#[test]
fn a_packs_component_is_offered_with_its_import_unless_the_document_names_it() {
    let notes = [
        PackComponent {
            name: "note".into(),
            from: "@site/components@1".into(),
            description: Some("The site's own.".into()),
            ..PackComponent::default()
        },
        PackComponent {
            name: "box".into(),
            from: "@site/components@1".into(),
            ..PackComponent::default()
        },
    ];
    let items = completed_with("::: no|\n", &notes);
    let note = items
        .iter()
        .find(|item| item.label == "note")
        .expect("the pack's `note`");
    assert_eq!(
        note.detail.as_deref(),
        Some("imports it from `@site/components@1`")
    );
    let Some(Documentation::MarkupContent(documentation)) = &note.documentation else {
        panic!("its documentation");
    };
    assert_eq!(
        documentation.value,
        "**`note`**, from `@site/components@1`\n\nThe site's own."
    );
    let edit = &note.additional_text_edits.as_ref().expect("its import")[0];
    assert!(
        edit.new_text
            .contains("- from: \"@site/components@1\"\n      names: [note]"),
        "{}",
        edit.new_text
    );
    assert_eq!(
        items.iter().filter(|item| item.label == "box").count(),
        1,
        "`box` is core's already"
    );
    let flow = completed_with("---\nmd: {lang: en}\n---\n::: no|\n", &notes);
    assert!(
        flow.iter().all(|item| item.label != "note"),
        "no edit to make"
    );
    assert!(
        completed_with("::: box {bor|}\n::: /box\n", &notes)
            .iter()
            .all(|item| item.label != "note"),
        "not a name"
    );
}

#[test]
fn a_name_not_typed_yet_offers_the_packs_components_with_their_import() {
    let chart = [PackComponent {
        name: "chart".into(),
        from: "@comp-markdown/chart@1".into(),
        ..PackComponent::default()
    }];
    for marked in ["::: |\n", ":: |\n"] {
        let items = completed_with(marked, &chart);
        let found = items
            .iter()
            .find(|item| item.label == "chart")
            .unwrap_or_else(|| panic!("the pack's `chart` at {marked:?}"));
        assert!(found.additional_text_edits.is_some(), "its import");
        assert!(
            items.iter().any(|item| item.label == "box"),
            "core's names too"
        );
    }
}

/// A pack component that renders `languages`.
fn renderer(name: &str, from: &str, languages: &[&str]) -> PackComponent {
    let mut signature = compmd::tree::Signature::default();
    signature.renders = Some(languages.iter().map(ToString::to_string).collect());
    PackComponent {
        name: name.into(),
        from: from.into(),
        signature: Some(signature),
        ..PackComponent::default()
    }
}

/// The first additional edit's text of the item labelled `label`, and how many items have that label.
fn import_of(items: &[CompletionItem], label: &str) -> (String, usize) {
    let labelled: Vec<&CompletionItem> = items.iter().filter(|item| item.label == label).collect();
    let text = labelled
        .first()
        .and_then(|item| item.additional_text_edits.as_ref())
        .map(|edits| edits[0].new_text.clone())
        .unwrap_or_default();
    (text, labelled.len())
}

#[test]
fn a_fences_language_offers_the_languages_packs_render_with_their_import() {
    let packs = [
        renderer("mermaid", "@comp-markdown/mermaid@0.3", &["mermaid"]),
        renderer("diagram", "@kit/diagrams@1", &["mermaid", "dot"]),
    ];
    let items = completed_with("```mer|\ngraph TD\n```\n", &packs);
    let (yaml, both) = import_of(&items, "mermaid");
    assert_eq!(both, 2, "two packs render it: both offered");
    assert!(
        yaml.starts_with("---\nmd:\n  import:\n    - from: \"@comp-markdown/mermaid@0.3\"\n      names: [mermaid]"),
        "{yaml}"
    );
    let mermaid = items
        .iter()
        .find(|item| item.label == "mermaid")
        .expect("offered");
    assert_eq!(mermaid.kind, Some(CompletionItemKind::VALUE));
    assert_eq!(
        mermaid.detail.as_deref(),
        Some("imports `mermaid` from `@comp-markdown/mermaid@0.3`")
    );
    assert_eq!(import_of(&items, "dot").1, 1);
    let empty = completed_with("```|\n", &packs);
    assert_eq!(
        import_of(&empty, "dot").1,
        1,
        "before a language is written"
    );
    let toml = completed_with("+++\ntitle = \"A\"\n+++\n\n```|\n", &packs);
    assert!(
        import_of(&toml, "dot")
            .0
            .starts_with("[[md.import]]\nfrom = \"@kit/diagrams@1\""),
        "{toml:?}"
    );
    let in_yaml = completed_with("---\ntitle: A\n---\n\n```|\n", &packs);
    assert!(import_of(&in_yaml, "dot").0.starts_with("md:\n  import:\n"));
}

#[test]
fn a_language_the_document_renders_is_offered_once_without_an_import() {
    let shout = "```compmd component=shout\nrenders: [yell]\n---\n{{code}}\n```\n\n";
    let packs = [renderer("loud", "@kit/loud@1", &["yell"])];
    let items = completed_with(&format!("{shout}```ye|\nhi\n```\n"), &packs);
    let yell: Vec<&CompletionItem> = items.iter().filter(|item| item.label == "yell").collect();
    assert_eq!(yell.len(), 1);
    assert_eq!(yell[0].additional_text_edits, None);
    assert_eq!(yell[0].detail.as_deref(), Some("drawn by `shout`"));
}

#[test]
fn params_with_their_documentation_and_values() {
    let border = item("::: box {|}\n::: /box\n", "border");
    assert_eq!(border.kind, Some(CompletionItemKind::PROPERTY));
    assert!(
        documentation(&border).starts_with("`border`: "),
        "{border:?}"
    );
    assert_eq!(
        item("::: box {bor|}\n::: /box\n", "border").kind,
        Some(CompletionItemKind::PROPERTY)
    );
    assert_eq!(
        item("::: box {border=s|}\n::: /box\n", "subtle").kind,
        Some(CompletionItemKind::ENUM_MEMBER)
    );
}

#[test]
fn paths_and_functions_with_the_catalogs_documentation() {
    let doc = item("{{ md.d| }}\n", "doc");
    assert_eq!(
        (doc.kind, doc.documentation),
        (Some(CompletionItemKind::FIELD), None)
    );
    let number = item("::: box {padding=(md.n|)}\n::: /box\n", "number");
    assert_eq!(number.kind, Some(CompletionItemKind::FUNCTION));
    assert!(documentation(&number).starts_with("```cel\n"), "{number:?}");
    let called = item("::: box {padding=(md.numb|er(1))}\n::: /box\n", "number");
    assert!(documentation(&called).contains("(spec §8.2)"));
    let method = item(
        "---\ntitle: Notes\n---\n\n::: box {padding=(md.doc.title.s|)}\n::: /box\n",
        "size",
    );
    assert_eq!(method.kind, Some(CompletionItemKind::FUNCTION));
}

#[test]
fn a_documents_own_function_with_its_fences_signature_and_doc() {
    let text = "```compmd function=initial\nparams:\n  name: string\nreturns: string\ndoc: The first letter of a name.\n---\nname.substring(0, 1)\n```\n\n:value[A]{of=(ini|)}\n";
    let initial = item(text, "initial");
    assert_eq!(initial.kind, Some(CompletionItemKind::FUNCTION));
    assert_eq!(
        initial.detail.as_deref(),
        Some("initial(name: string) → string")
    );
    let documented = documentation(&initial);
    assert!(
        documented.contains("The first letter of a name.") && documented.contains("(spec §7.9)"),
        "{documented}"
    );
    let math = item(":value[A]{of=(math.ab|)}\n", "abs");
    assert_eq!(math.kind, Some(CompletionItemKind::FUNCTION));
    assert!(documentation(&math).starts_with("```cel\n"));
}

#[test]
fn operators_and_literals_with_the_catalogs_documentation() {
    let member = item("::: if {when=(x i|)}\nYes.\n::: /if\n", "in");
    assert_eq!(member.kind, Some(CompletionItemKind::OPERATOR));
    assert!(
        documentation(&member).contains("a in b"),
        "{}",
        documentation(&member)
    );
    let null = item("::: if {when=(x == n|)}\nYes.\n::: /if\n", "null");
    assert_eq!(null.kind, Some(CompletionItemKind::VALUE));
    let on_operator = item("::: if {when=(a &|& b)}\nYes.\n::: /if\n", "||");
    assert_eq!(on_operator.kind, Some(CompletionItemKind::OPERATOR));
}

#[test]
fn slots_frontmatter_keys_and_types() {
    assert!(
        completed("---\nmd:\n  la|\n---\n")
            .iter()
            .all(|item| item.kind == Some(CompletionItemKind::PROPERTY))
    );
    let types = completed("---\nmd:\n  inputs:\n    n: num|\n---\n");
    assert!(types.iter().any(
        |item| item.label == "number" && item.kind == Some(CompletionItemKind::TYPE_PARAMETER)
    ));
    let slots = completed("::: box\nA.\n\n:: #f|\nB.\n::: /box\n");
    assert!(
        slots
            .iter()
            .all(|item| item.kind == Some(CompletionItemKind::FIELD))
    );
    assert_eq!(completed("Just te|xt.\n"), Vec::new());
}

#[test]
fn a_file_param_of_a_document_in_no_folder_offers_no_file() {
    let tune = "```compmd component=tune\nparams:\n  src: file\n---\nA tune.\n```\n\n";
    assert_eq!(completed(&format!("{tune}:: tune[x] {{src=|}}\n")), []);
}

#[test]
fn a_completion_is_a_function_on_a_function_and_text_on_nothing() {
    let plain = compmd::hints::Completion::new("x", None);
    let function = Subject::Function {
        name: "nowhere".into(),
        function: None,
        definition: None,
    };
    assert_eq!(
        described(Some(&function), &plain),
        (CompletionItemKind::FUNCTION, None)
    );
    assert_eq!(described(None, &plain), (CompletionItemKind::TEXT, None));
}
