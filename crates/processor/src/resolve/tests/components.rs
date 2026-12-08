use super::*;

#[test]
fn core_is_built_in_even_when_the_host_has_a_pack_of_its_name() {
    let impostor = json!({ "@compmd/core": [{ "version": "1.0.0", "files": {
        "package.json": "{\"name\": \"@compmd/core\", \"version\": \"1.0.0\"}",
        "index.comp.md": "Not core.\n",
    } }] });
    let packs = packs_of(impostor.clone());
    let store = Store {
        files: &(),
        packs: &packs,
        props: &(),
    };
    let manifest = Origin::Pack("@compmd/core@1.0.0/package.json".parse().expect("a place"));
    assert_eq!(store.read(&manifest), None, "the host isn't asked");
    let resolved = resolved(
        &[("input.comp.md", ":: box[B]\n")],
        impostor,
        &["@compmd/core"],
    );
    assert_eq!(resolved.documents.len(), 2, "the document and core, once");
    let core = resolved.document(bound(&resolved, "box").document);
    assert!(core.origin.is_core());
    assert_eq!(core.text, CORE_TEXT);
}

#[test]
fn a_component_file_is_bound_with_its_signature_fence() {
    let input = "---\nmd:\n  import:\n    - from: ./charts/Chart.jsx\n      names: [{name: Chart, as: plot}]\n---\n\n```compmd component=plot signature\nparams:\n  rows: array\n```\n";
    let resolved = resolved(
        &[
            ("input.comp.md", input),
            ("charts/Chart.jsx", "export default () => null;"),
        ],
        json!({}),
        &[],
    );
    let plot = bound(&resolved, "plot");
    assert!(
        matches!(&plot.body, Body::File { origin: Origin::File(path), .. } if path.as_str() == "charts/Chart.jsx")
    );
    assert!(
        plot.signature.is_some() && plot.body.supported(&Policy::default()) && plot.body.is_host()
    );
}

#[test]
fn a_component_used_twice_is_reached_once_and_an_ambiguous_renderer_is_reached_by_no_block() {
    let renderer = |name: &str, extra: &str| {
        format!(
            "---\nmd:\n  export:\n    names: \"*\"\n---\n\n```compmd component={name}\nrenders: plot\n---\nA plot.\n```\n{extra}"
        )
    };
    let a = renderer("aplot", "\n```compmd component=card\n---\nA card.\n```\n");
    let b = renderer("bplot", "");
    let input = "---\nmd:\n  import:\n    - from: ./a.comp.md\n      names: \"*\"\n    - from: ./b.comp.md\n      names: \"*\"\n---\n\n:: card[Tides]\n\n:: card[Ferries]\n\n```plot\n1, 2\n```\n";
    let resolved = resolved(
        &[
            ("input.comp.md", input),
            ("a.comp.md", &a),
            ("b.comp.md", &b),
        ],
        json!({}),
        &[],
    );
    let card = resolved
        .document(resolved.main)
        .names
        .components()
        .find_map(|(name, id)| (name == "card").then_some(id))
        .expect("card");
    assert_eq!(
        resolved.reached_components(),
        HashSet::from([card]),
        "`plot` is drawn by `aplot` or `bplot`, so by neither"
    );
}

#[test]
fn an_ambient_packs_newest_release_gives_the_processors_components() {
    let release = |version: &str, component: &str| {
        json!({ "version": version, "files": {
            "package.json": format!("{{\"name\": \"@host/c\", \"version\": \"{version}\"}}"),
            "index.comp.md": format!("---\nmd:\n  export:\n    names: \"*\"\n---\n\n```compmd component={component}\n---\nX.\n```\n\n```compmd component=tag signature\nparams: {{}}\n```\n"),
        } })
    };
    let packs = json!({ "@host/c": [release("1.0.0", "old"), release("1.1.0", "new")] });
    let resolved = resolved(&[("input.comp.md", ":: tag[T]\n")], packs, &["@host/c"]);
    assert_eq!(bound(&resolved, "tag").body, Body::Processor);
    assert_eq!(bound(&resolved, "new").name, "new");
    assert!(resolved.document(resolved.main).names.get("old").is_none());
}
