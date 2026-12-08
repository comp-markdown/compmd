//! Component analysis in a processor: W104 for a signature its component's code doesn't match.

use std::collections::HashMap;
use std::path::Path;

use compmd::{Ambient, ParseOptions, Processor};
use serde_json::Value;

use super::*;

/// The W104s of the document `a.comp.md` among `files`, processed with the reader, each `line:column message`.
fn analysed(files: &[(&str, &str)]) -> Vec<String> {
    let files: HashMap<String, String> = files
        .iter()
        .map(|(path, text)| ((*path).to_owned(), (*text).to_owned()))
        .collect();
    let text = files["a.comp.md"].clone();
    let resolved = Processor::new("a.comp.md", text)
        .parse(&ParseOptions::default())
        .analysing(ComponentReader)
        .resolve(files, (), &Ambient::default());
    resolved
        .diagnostics()
        .iter()
        .filter(|diagnostic| diagnostic.code.to_string() == "W104")
        .map(|diagnostic| {
            format!(
                "{}:{} {}",
                diagnostic.range.start.line, diagnostic.range.start.column, diagnostic.message
            )
        })
        .collect()
}

#[test]
fn checks_an_imported_component_file_by_the_name_its_import_gives_it_and_leaves_one_it_cant_read() {
    let document = "---\nmd:\n  import:\n    - from: ./Card.svelte\n      names: [{name: Card, as: card}]\n    - from: ./Gauge.jsx\n      names: [{name: Gauge, as: gauge}]\n---\n\n```compmd component=card signature\nparams:\n  title: string\nslots: [default]\n```\n\n```compmd component=gauge signature\nparams:\n  value: number\n```\n";
    let found = analysed(&[
        ("a.comp.md", document),
        (
            "Card.svelte",
            "<script>\n  let { title } = $props();\n</script>\n",
        ),
        (
            "Gauge.jsx",
            "export default function Gauge(props) { return null; }",
        ),
    ]);
    assert_eq!(
        found,
        [
            "10:1 the signature declares the slot `default`, which Card.svelte has no prop for (`children`)"
        ]
    );
}

#[test]
fn leaves_a_component_whose_code_isnt_there() {
    let document = "```svelte component=empty\n```\n\n```compmd component=empty signature\nparams:\n  value: number\n```\n";
    assert_eq!(analysed(&[("a.comp.md", document)]), Vec::<String>::new());
}

/// Each conformance case that needs component analysis gives its diagnostics, processed with the reader.
#[test]
fn passes_the_conformance_cases_that_need_component_analysis() {
    let cases = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../conformance/resolve");
    let mut ran = 0;
    for entry in std::fs::read_dir(&cases).expect("the cases") {
        let case = entry.expect("a case").path();
        let Ok(meta) = std::fs::read_to_string(case.join("case.json")) else {
            continue;
        };
        if !meta.contains("component-analysis") {
            continue;
        }
        let text = std::fs::read_to_string(case.join("input.comp.md")).expect("its document");
        let expected: Value = serde_json::from_str(
            &std::fs::read_to_string(case.join("diagnostics.json")).expect("its diagnostics"),
        )
        .expect("JSON");
        let resolved = Processor::new("input.comp.md", text)
            .parse(&ParseOptions::default())
            .analysing(ComponentReader)
            .resolve((), (), &Ambient::default());
        let found: Vec<(String, usize, usize)> = resolved
            .diagnostics()
            .iter()
            .map(|diagnostic| {
                (
                    diagnostic.code.to_string(),
                    diagnostic.range.start.line,
                    diagnostic.range.start.column,
                )
            })
            .collect();
        let wanted: Vec<(String, usize, usize)> = expected
            .as_array()
            .expect("a list")
            .iter()
            .map(|diagnostic| {
                let number = |key: &str| {
                    usize::try_from(diagnostic[key].as_u64().expect("a number")).expect("small")
                };
                (
                    diagnostic["code"].as_str().expect("a code").to_owned(),
                    number("line"),
                    number("column"),
                )
            })
            .collect();
        let mut found = found;
        found.sort();
        let mut wanted = wanted;
        wanted.sort();
        assert_eq!(found, wanted, "{}", case.display());
        ran += 1;
    }
    assert_eq!(ran, 1, "the cases that need component analysis");
}
