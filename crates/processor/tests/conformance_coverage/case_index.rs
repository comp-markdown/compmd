//! What each case of the set covers: the sections its `case.json` names, the codes it expects and the text of its files.

use std::fs;
use std::path::{Path, PathBuf};

use serde_json::Value;

use crate::common::{conformance, files_of, read_json};
use crate::spec_text::Example;

/// A case, by its folder under the set (`containers/basic`), and what it covers.
pub(crate) struct Case {
    pub(crate) id: String,
    pub(crate) sections: Vec<String>,
    pub(crate) codes: Vec<String>,
    texts: Vec<String>,
}

impl Case {
    /// Whether a file of the case holds the example as written, or indented as a whole, as a fragment of a
    /// frontmatter is under `md:`.
    pub(crate) fn holds(&self, example: &Example) -> bool {
        self.texts.iter().any(|text| holds(text, &example.text))
    }
}

/// Every case of the set, a document's or a pure expression's, in the order of their folders.
pub(crate) fn cases() -> Vec<Case> {
    let mut folders = Vec::new();
    case_folders(&conformance(), &mut folders);
    folders.iter().map(|dir| case_of(dir)).collect()
}

fn case_of(dir: &Path) -> Case {
    let case = read_json(&dir.join("case.json")).expect("case.json");
    let id = dir.strip_prefix(conformance()).unwrap_or(dir);
    Case {
        id: id.to_string_lossy().replace('\\', "/"),
        sections: case["sections"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(|section| section.as_str().map(str::to_owned))
            .collect(),
        codes: expected_codes(dir, &case),
        texts: files_of(dir).into_values().collect(),
    }
}

/// Each folder under the set with a `case.json`.
fn case_folders(dir: &Path, out: &mut Vec<PathBuf>) {
    let mut entries: Vec<PathBuf> = fs::read_dir(dir)
        .expect("a readable folder")
        .flatten()
        .map(|entry| entry.path())
        .collect();
    entries.sort();
    if dir.join("case.json").is_file() {
        out.push(dir.to_path_buf());
    }
    for entry in entries.into_iter().filter(|path| path.is_dir()) {
        case_folders(&entry, out);
    }
}

/// The codes a case expects: its `diagnostics.json`'s, and a pure expression's `refused` and evaluations' errors.
fn expected_codes(dir: &Path, case: &Value) -> Vec<String> {
    let diagnostics = read_json(&dir.join("diagnostics.json"))
        .and_then(|diagnostics| diagnostics.as_array().cloned())
        .unwrap_or_default();
    let evaluations = case["evaluations"].as_array().into_iter().flatten();
    let mut codes: Vec<String> = diagnostics
        .iter()
        .chain([&case["refused"]])
        .chain(evaluations.map(|evaluation| &evaluation["error"]))
        .filter_map(|value| value["code"].as_str().map(str::to_owned))
        .collect();
    codes.sort();
    codes.dedup();
    codes
}

fn holds(text: &str, example: &str) -> bool {
    (0..=8).step_by(2).any(|width| {
        let by = " ".repeat(width);
        let indented: Vec<String> = example
            .lines()
            .map(|line| {
                if line.is_empty() {
                    String::new()
                } else {
                    format!("{by}{line}")
                }
            })
            .collect();
        text.contains(&indented.join("\n"))
    })
}

#[test]
fn an_example_is_held_as_written_or_indented_as_a_whole() {
    assert!(holds(
        "---\nmd:\n  import:\n\n    - from: a\n---\n",
        "import:\n\n  - from: a"
    ));
    assert!(!holds("import:\n- from: a", "import:\n  - from: a"));
}
