//! A writable `file` param's destination: the document's own (F009 otherwise), with no W134 for a file not there yet.

use crate::host::Files;
use crate::resolve::Ambient;
use crate::testing::{codes_at, parsed};

/// A host component `sketch` whose `src` is its state file.
const SKETCH: &str = "```jsx component=sketch runtime=react@19\nexport default () => null;\n```\n\n```compmd component=sketch signature\nparams:\n  src: {type: file, write: true, accept: [.excalidraw]}\n```\n\n";

/// A root folder with no files, which the host has whole.
struct NewFolder;

impl Files for NewFolder {
    fn file(&self, _: &str) -> Option<String> {
        None
    }

    fn has_file(&self, _: &str) -> Option<bool> {
        Some(false)
    }
}

#[test]
fn a_writable_params_file_not_there_yet_is_no_w134() {
    let processor = parsed(&format!(
        "{SKETCH}:: sketch[The plan] {{src=./plan.excalidraw}}\n"
    ))
    .resolve(NewFolder, (), &Ambient::default())
    .validate(&[]);
    assert_eq!(
        codes_at(&processor),
        Vec::<String>::new(),
        "its first save creates it"
    );
}

#[test]
fn a_writable_params_interpolated_file_is_known_only_once_expanded() {
    let processor = parsed(&format!(
        "---\nplan: garden\n---\n\n{SKETCH}:: sketch[The plan] {{src=\"./{{{{md.doc.plan}}}}.excalidraw\"}}\n"
    ))
    .resolve(NewFolder, (), &Ambient::default())
    .validate(&[]);
    assert_eq!(codes_at(&processor), Vec::<String>::new());
}

#[test]
fn a_writable_param_naming_a_servers_file_is_f009() {
    let uses = ":: sketch[A] {src=https://example.org/plan.excalidraw}\n\n:: sketch[B] {src=http://example.org/plan.excalidraw}\n";
    let processor = parsed(&format!("{SKETCH}{uses}"))
        .resolve(NewFolder, (), &Ambient::default())
        .validate(&[]);
    assert_eq!(codes_at(&processor), ["F009 10:19", "F009 12:19"]);
    let message = &processor.diagnostics()[0].message;
    assert!(message.contains("a server's"), "{message}");
}

#[test]
fn a_writable_param_written_in_a_pack_names_the_packs_file_and_is_f009() {
    let index = format!(
        "---\nmd:\n  export:\n    names: [plan]\n---\n\n{SKETCH}```compmd component=plan\n---\n:: sketch[Plan] {{src=./empty.excalidraw}}\n```\n"
    );
    let packs: std::collections::HashMap<String, Vec<crate::host::LoadedRelease>> =
        serde_json::from_value(serde_json::json!({ "@acme/kit": [{
            "version": "1.0.0",
            "files": {
                "package.json": "{\"name\": \"@acme/kit\", \"version\": \"1.0.0\"}",
                "index.comp.md": index,
            },
        }] }))
        .expect("packs");
    let text = "---\nmd:\n  import:\n    - from: \"@acme/kit@1\"\n      names: [plan]\n---\n\n:: plan[Plan]\n";
    let processor = parsed(text)
        .resolve(NewFolder, packs, &Ambient::default())
        .validate(&[]);
    let messages: Vec<&str> = processor
        .diagnostics()
        .iter()
        .map(|diagnostic| diagnostic.message.as_str())
        .collect();
    assert!(
        messages
            .iter()
            .any(|message| message.contains("the pack's own")),
        "{messages:?}"
    );
}

#[test]
fn a_writable_param_given_by_the_caller_in_a_pack_is_the_callers() {
    let index = format!(
        "---\nmd:\n  export:\n    names: [plan]\n---\n\n{SKETCH}```compmd component=plan\nparams:\n  src: {{type: file, write: true, accept: [.excalidraw]}}\n---\n:: sketch[Plan] {{src=(src)}}\n```\n"
    );
    let packs: std::collections::HashMap<String, Vec<crate::host::LoadedRelease>> =
        serde_json::from_value(serde_json::json!({ "@acme/kit": [{
            "version": "1.0.0",
            "files": {
                "package.json": "{\"name\": \"@acme/kit\", \"version\": \"1.0.0\"}",
                "index.comp.md": index,
            },
        }] }))
        .expect("packs");
    let text = "---\nmd:\n  import:\n    - from: \"@acme/kit@1\"\n      names: [plan]\n---\n\n:: plan[Plan] {src=./plan.excalidraw}\n";
    let processor = parsed(text)
        .resolve(NewFolder, packs, &Ambient::default())
        .validate(&[]);
    assert_eq!(codes_at(&processor), Vec::<String>::new());
}
