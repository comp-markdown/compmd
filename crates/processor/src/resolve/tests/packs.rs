use super::*;

#[test]
fn a_packs_own_file_is_loaded_once() {
    let kit = json!({ "@acme/kit": [{ "version": "2.0.0", "files": {
        "package.json": "{\"name\": \"@acme/kit\", \"version\": \"2.0.0\"}",
        "index.comp.md": "---\nmd:\n  import:\n    - from: ./parts.comp.md\n      names: [part]\n  export:\n    names: [part]\n---\n",
        "parts.comp.md": "---\nmd:\n  export:\n    names: \"*\"\n---\n\n```compmd component=part\n---\nPart.\n```\n",
    } }] });
    let input = "---\nmd:\n  import:\n    - from: \"@acme/kit@2\"\n      names: [part]\n    - from: \"@acme/kit\"\n      names: \"*\"\n---\n";
    let resolved = resolved(&[("input.comp.md", input)], kit, &[]);
    let parts = resolved
        .documents
        .iter()
        .filter(|document| document.origin.to_string() == "@acme/kit@2.0.0/parts.comp.md");
    assert_eq!(parts.count(), 1);
}

#[test]
fn a_packs_document_is_its_compmd_fields_path_or_its_objects_document() {
    for field in [
        r#""./kit.comp.md""#,
        r#"{"document": "kit.comp.md", "languages": [{"id": "mermaid"}]}"#,
    ] {
        let kit = json!({ "@acme/kit": [{ "version": "1.0.0", "files": {
            "package.json": format!("{{\"name\": \"@acme/kit\", \"version\": \"1.0.0\", \"compmd\": {field}}}"),
            "kit.comp.md": "Kit.\n",
        } }] });
        let input = "---\nmd:\n  import:\n    - from: \"@acme/kit@1\"\n      names: \"*\"\n---\n";
        let resolved = resolved(&[("input.comp.md", input)], kit, &[]);
        assert!(
            resolved
                .documents
                .iter()
                .any(|document| document.origin.to_string() == "@acme/kit@1.0.0/kit.comp.md"),
            "{field}"
        );
    }
}

#[test]
fn a_broken_release_is_f035_and_loads_nothing() {
    let kit = json!({ "@acme/kit": [{ "version": "1.0.0", "broken": "its tarball doesn't match `dist.integrity`", "files": {
        "package.json": "{\"name\": \"@acme/kit\", \"version\": \"1.0.0\"}",
        "index.comp.md": "Kit.\n",
    } }] });
    let input = "---\nmd:\n  import:\n    - from: \"@acme/kit@1\"\n      names: \"*\"\n---\n";
    let resolved = resolved(&[("input.comp.md", input)], kit, &[]);
    let [found] = resolved.diagnostics().collect::<Vec<_>>()[..] else {
        panic!("one diagnostic");
    };
    assert_eq!(found.code, crate::diagnostic::Code::F035);
    assert!(
        found
            .message
            .contains("`@acme/kit@1.0.0`: its tarball doesn't match")
    );
    assert_eq!(resolved.documents.len(), 2, "core and the document");
    assert!(resolved.missing.is_empty(), "a release was given");
}
