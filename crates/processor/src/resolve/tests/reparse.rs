use super::*;

#[test]
fn a_document_is_parsed_again_only_when_its_text_changed() {
    let text =
        "---\nmd:\n  import:\n    - from: ./kit.comp.md\n      names: [card]\n---\n\n:: card[x]\n";
    let kit = |body: &str| format!("```compmd component=card\n---\n{body}\n```\n");
    let mut known = Parses::default();
    let mut resolve_with = |kit: &str| {
        let files = HashMap::from([("kit.comp.md".to_string(), kit.to_string())]);
        let store = Store {
            files: &files,
            packs: &(),
            props: &(),
        };
        let parsed = parse_document(text, &ParseOptions::default());
        let resolved = resolve_document(
            "input.comp.md",
            text.to_string(),
            parsed,
            store,
            Host {
                ambient: &Ambient::default(),
                policy: &Policy::default(),
            },
            &mut known,
        );
        resolved
            .ids()
            .map(|id| Rc::clone(&resolved.document(id).root))
            .collect::<Vec<_>>()
    };
    let first = resolve_with(&kit("One."));
    let same = resolve_with(&kit("One."));
    let changed = resolve_with(&kit("Two."));
    assert_eq!(first.len(), 3, "core, the processed document and the kit");
    let shared = |one: &[Rc<Root>], other: &[Rc<Root>]| {
        one.iter()
            .zip(other)
            .filter(|(one, other)| Rc::ptr_eq(one, other))
            .count()
    };
    assert_eq!(shared(&first, &same), 2, "core and the kit are kept");
    assert_eq!(
        shared(&first, &changed),
        1,
        "the changed kit is parsed again"
    );
}
