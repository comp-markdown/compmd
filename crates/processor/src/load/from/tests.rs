use super::*;
use crate::expand;
use crate::host::{LoadedRelease, RemoteResponse};
use crate::parse::ParseOptions;
use crate::processor::{Expanded, Processor};
use crate::resolve::Ambient;
use crate::testing::{codes_at, context};
use serde_json::json;
use std::collections::HashMap;

/// `text` beside `files`, with `@acme/kit` holding `ports.json`, remote data allowed from `https://data.example.com`
/// and fetched from `fetch`.
fn loaded(
    text: &str,
    files: &[(&str, &str)],
    fetch: HashMap<String, RemoteResponse>,
) -> Processor<Expanded> {
    let files: HashMap<String, String> = files
        .iter()
        .map(|(path, text)| ((*path).to_string(), (*text).to_string()))
        .collect();
    let packs: HashMap<String, Vec<LoadedRelease>> =
        serde_json::from_value(json!({ "@acme/kit": [{
        "version": "1.0.0",
        "files": {
            "package.json": "{\"name\": \"@acme/kit\", \"version\": \"1.0.0\"}",
            "index.comp.md": "Kit.\n",
            "ports.json": "[\"Oslo\"]",
        },
    }] }))
        .expect("packs");
    Processor::new("notes.comp.md", text)
        .parse(&ParseOptions::default())
        .resolve(files, packs, &Ambient::default())
        .validate(&["https://data.example.com".to_string()])
        .load(context(), fetch, ())
        .expand(&expand::Options::default())
}

fn json_response(text: &str) -> RemoteResponse {
    RemoteResponse {
        text: text.into(),
        content_type: Some("application/json".into()),
    }
}

#[test]
fn values_stay_in_their_segment() {
    assert_eq!(encoded("eu west"), "eu%20west");
    assert_eq!(encoded("a/b?c&d#e"), "a%2Fb%3Fc%26d%23e");
    assert_eq!(encoded(".."), "%2E%2E");
    assert_eq!(encoded("v1.2"), "v1.2");
    assert_eq!(encoded("é"), "%C3%A9");
    assert_eq!(encoded(""), "");
}

#[test]
fn paths_lose_their_query_and_fragment() {
    assert_eq!(path_of("https://a.org/x.csv?y=1"), "https://a.org/x.csv");
    assert_eq!(path_of("https://a.org/x.json#top"), "https://a.org/x.json");
}

#[test]
fn a_from_fills_in_its_documents_values_and_refuses_a_path_none_has() {
    let fetch = HashMap::from([(
        "https://data.example.com/eu%20west/ports.json".to_string(),
        json_response("[]"),
    )]);
    let text = "---\nregion: eu west\nmd:\n  data:\n    - from: \"https://data.example.com/{{md.doc.region}}/ports.json\"\n      as: ports\n    - from: \"https://data.example.com/{{md.doc.region.name}}/ports.json\"\n      as: missing\n---\n";
    let processor = loaded(text, &[], fetch);
    assert_eq!(
        codes_at(&processor),
        ["F014 7:41"],
        "the first is fetched; `region` has no `name`"
    );
}

#[test]
fn an_imported_documents_from_has_no_inputs() {
    let fetch = HashMap::from([(
        "https://data.example.com/ports.json".to_string(),
        json_response("[]"),
    )]);
    let shelf = "---\nmd:\n  export:\n    names: \"*\"\n  data:\n    - from: \"https://data.example.com/{{md.input.region}}ports.json\"\n      as: ports\n---\n\n```compmd component=shelf\n---\nA shelf.\n```\n";
    let text = "---\nmd:\n  inputs:\n    region: string = \"eu/\"\n  import:\n    - from: ./shelf.comp.md\n      names: [shelf]\n---\n";
    let processor = loaded(text, &[("shelf.comp.md", shelf)], fetch);
    assert_eq!(codes_at(&processor), ["F014 6:41"], "in the shelf");
}

#[test]
fn an_imported_documents_from_reads_its_own_frontmatter() {
    let fetch = HashMap::from([(
        "https://data.example.com/north/ports.json".to_string(),
        json_response("[\"Tromsø\"]"),
    )]);
    let shelf = "---\nregion: north\nmd:\n  export:\n    names: \"*\"\n  data:\n    - from: \"https://data.example.com/{{md.doc.region}}/ports.json\"\n      as: ports\n---\n\n```compmd component=shelf\n---\n:value[none]{of=(md.data.ports[0])}\n```\n";
    let text = "---\nmd:\n  import:\n    - from: ./shelf.comp.md\n      names: [shelf]\n---\n\n:: shelf[]\n";
    let processor = loaded(text, &[("shelf.comp.md", shelf)], fetch);
    assert_eq!(codes_at(&processor), Vec::<String>::new());
    let tree = serde_json::to_string(processor.expanded()).expect("a tree");
    assert!(tree.contains("Tromsø"), "{tree}");
}

#[test]
fn a_path_neither_md_doc_nor_md_input_reads_as_null() {
    let doc = Value::from_json(&json!({ "region": "north" }));
    assert!(matches!(
        lookup_path("md.data.region", &doc, &Value::Null),
        Value::Null
    ));
    assert!(matches!(
        lookup_path("region", &doc, &Value::Null),
        Value::Null
    ));
}

#[test]
fn a_packs_file_is_read_from_the_release_the_document_imports() {
    let text = "---\nmd:\n  import:\n    - from: \"@acme/kit@1\"\n      names: \"*\"\n  data:\n    - from: \"@acme/kit/ports.json\"\n      as: ports\n    - from: \"@acme/other/ports.json\"\n      as: other\n---\n\n::: each {in=(md.data.ports) as=p}\n{{p}}\n::: /each\n";
    let processor = loaded(text, &[], HashMap::new());
    assert_eq!(
        codes_at(&processor),
        ["F026 9:13"],
        "`@acme/other` isn't imported"
    );
    let tree = serde_json::to_string(processor.expanded()).expect("a tree");
    assert!(tree.contains("Oslo"), "{tree}");
}
