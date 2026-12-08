//! Data imports loaded: remote, `host:` and local sources, their fallbacks, what is pending, and their schemas.

use crate::expand;
use crate::host::{Data, Fetch, RemoteResponse, WithPending};
use crate::parse::ParseOptions;
use crate::processor::{Expanded, Processor};
use crate::resolve::Ambient;
use crate::testing::{codes_at, context};
use serde_json::{Value, json};
use std::collections::{HashMap, HashSet};

mod objects;

/// `text` beside `files`, with remote data allowed from `https://data.example.com`, loaded from `fetch` and `data`.
fn loaded(
    text: &str,
    files: &[(&str, &str)],
    fetch: impl Fetch + 'static,
    data: impl Data + 'static,
    report: bool,
) -> Processor<Expanded> {
    let files: HashMap<String, String> = files
        .iter()
        .map(|(path, text)| ((*path).to_string(), (*text).to_string()))
        .collect();
    let ambient = Ambient {
        packs: Vec::new(),
        report,
    };
    Processor::new("notes.comp.md", text)
        .parse(&ParseOptions::default())
        .resolve(files, (), &ambient)
        .validate(&["https://data.example.com".to_string()])
        .load(context(), fetch, data)
        .expand(&expand::Options::default())
}

fn host_data(source: &str, value: Value) -> HashMap<String, Value> {
    HashMap::from([(source.to_string(), value)])
}

fn no_fetch() -> HashMap<String, RemoteResponse> {
    HashMap::new()
}

#[test]
fn a_remote_source_of_an_unknown_format_is_f026_unless_it_has_a_fallback() {
    let fetch = HashMap::from([
        (
            "https://data.example.com/ports".to_string(),
            RemoteResponse {
                text: "[]".into(),
                content_type: None,
            },
        ),
        (
            "https://data.example.com/tides".to_string(),
            RemoteResponse {
                text: "[]".into(),
                content_type: Some("application/json".into()),
            },
        ),
    ]);
    let text = "---\nmd:\n  data:\n    - from: https://data.example.com/ports\n      as: ports\n    - from: https://data.example.com/ports\n      as: cached\n      fallback: ./ports.json\n    - from: https://data.example.com/tides\n      as: tides\n---\n";
    let processor = loaded(text, &[("ports.json", "[\"Oslo\"]")], fetch, (), false);
    assert_eq!(codes_at(&processor), ["F026 4:13"]);
}

#[test]
fn a_source_the_host_is_still_getting_is_pending_not_f026() {
    let pending = |source: &str| HashSet::from([source.to_string()]);
    let fetch = WithPending {
        held: no_fetch(),
        pending: pending("https://data.example.com/sales.json"),
    };
    let text = "---\nmd:\n  data:\n    - from: https://data.example.com/sales.json\n      as: sales\n    - from: https://data.example.com/sales.json\n      as: again\n    - from: host:tasks\n      as: tasks\n---\n";
    let data = WithPending {
        held: HashMap::<String, Value>::new(),
        pending: pending("tasks"),
    };
    let processor = loaded(text, &[], fetch, data, false);
    assert_eq!(codes_at(&processor), Vec::<String>::new());
}

#[test]
fn a_from_path_past_text_interpolates_nothing() {
    let fetch = HashMap::from([(
        "https://data.example.com/tides/.json".to_string(),
        RemoteResponse {
            text: "[]".into(),
            content_type: Some("application/json".into()),
        },
    )]);
    // A `json` input may hold anything, so validating knows any path in it; this one holds text.
    let text = "---\nmd:\n  inputs:\n    port: json = (\"Oslo\")\n  data:\n    - from: \"https://data.example.com/tides/{{md.input.port.name}}.json\"\n      as: tides\n---\n";
    let processor = loaded(text, &[], fetch, (), false);
    assert_eq!(
        codes_at(&processor),
        Vec::<String>::new(),
        "fetched from the URL without it"
    );
}

#[test]
fn a_local_file_that_fails_is_f026_even_with_a_fallback() {
    let text = "---\nmd:\n  data:\n    - from: ./notes.txt\n      as: notes\n    - from: ./missing.json\n      as: missing\n      fallback: ./cached.json\n---\n";
    let processor = loaded(
        text,
        &[("notes.txt", "Notes."), ("cached.json", "[]")],
        no_fetch(),
        (),
        false,
    );
    assert_eq!(codes_at(&processor), ["F026 4:13", "F026 6:13"]);
}

#[test]
fn host_data_that_breaks_its_schema_drops_the_record_at_the_import() {
    let text = "---\nmd:\n  data:\n    - from: host:tasks\n      as: tasks\n      schema:\n        title: string\n        extra: json\n---\n";
    let data = host_data(
        "tasks",
        json!([{ "title": "Write", "extra": [1] }, { "title": 3, "extra": {} }]),
    );
    let processor = loaded(text, &[], no_fetch(), data, false);
    assert_eq!(
        codes_at(&processor),
        ["F027 4:13"],
        "the title, never `json`"
    );
}

#[test]
fn a_local_files_broken_record_or_text_is_reported_inside_it() {
    let text = "---\nmd:\n  data:\n    - from: ./tides.csv\n      as: tides\n      schema:\n        height: number\n    - from: ./ports.json\n      as: ports\n---\n";
    let files = [
        ("tides.csv", "port,height\nOslo,1.2\nBergen,high\n"),
        ("ports.json", "[\"Oslo\",\n"),
    ];
    let processor = loaded(text, &files, no_fetch(), (), false);
    let found: Vec<(String, Option<&str>)> = processor
        .diagnostics()
        .iter()
        .map(|diagnostic| {
            let at = &diagnostic.range.start;
            (
                format!("{} {}:{}", diagnostic.code, at.line, at.column),
                diagnostic.file.as_deref(),
            )
        })
        .collect();
    assert_eq!(
        found,
        [
            ("F027 3:1".to_string(), Some("tides.csv")),
            ("F026 2:1".to_string(), Some("ports.json")),
        ],
        "the record's row; the end of the text, its line's first column"
    );
}

#[test]
fn host_objects_without_a_type_the_host_declares_are_f026() {
    let text = "---\nmd:\n  data:\n    - from: host:tasks\n      as: tasks\n---\n";
    let data = host_data("tasks", json!([{ "$object": "task", "title": "Write" }]));
    let processor = loaded(text, &[], no_fetch(), data, false);
    assert_eq!(codes_at(&processor), ["F026 4:13"]);
}

#[test]
fn a_host_source_is_w113_when_the_host_asks() {
    let text = "---\nmd:\n  data:\n    - from: host:tasks\n      as: tasks\n---\n";
    let data = host_data("tasks", json!([]));
    let processor = loaded(text, &[], no_fetch(), data, true);
    assert_eq!(codes_at(&processor), ["W113 4:13"]);
}

#[test]
fn the_sources_a_render_needs_are_each_listed_once_and_a_disallowed_origin_apart() {
    let text = "---\nmd:\n  data:\n    - from: https://data.example.com/tides.json\n      as: tides\n    - from: https://data.example.com/tides.json\n      as: again\n    - from: https://other.example.org/ports.json\n      as: ports\n    - from: host:tasks\n      as: tasks\n---\n";
    let validated = Processor::new("notes.comp.md", text)
        .parse(&ParseOptions::default())
        .resolve((), (), &Ambient::default())
        .validate(&["https://data.example.com".to_string()]);
    let needed = validated.sources(&context());
    assert_eq!(needed.remote, ["https://data.example.com/tides.json"]);
    assert_eq!(needed.disallowed, ["https://other.example.org/ports.json"]);
    assert_eq!(needed.host, ["tasks"]);
}
